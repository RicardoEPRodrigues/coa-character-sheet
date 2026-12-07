import type {
  AbilityKey,
  CharacterState,
  DieSize,
  ResolvedResourcePool,
  ResourcePoolDef,
} from '../types/index.js';
import { getClassById, getProgressionByClassId } from './dataLoader.js';

function evalPoolFormula(
  formula: string,
  level: number,
  pb: number,
  modifiers: Record<AbilityKey, number>,
  minMax = 0
): number {
  let val = 0;
  switch (formula) {
    case 'level':
      val = level;
      break;
    case 'level*5':
      val = level * 5;
      break;
    case 'pb':
      val = pb;
      break;
    case 'wisMod':
      val = modifiers.wis;
      break;
    case 'intMod':
      val = modifiers.int;
      break;
    case 'chaMod':
      val = modifiers.cha;
      break;
    case '1+conMod':
      val = 1 + modifiers.con;
      break;
    case '1+chaMod':
      val = 1 + modifiers.cha;
      break;
    default:
      val = 0;
  }
  return Math.max(minMax, val);
}

export function resolvePoolMax(
  pool: ResourcePoolDef,
  classLevel: number,
  pb: number,
  modifiers: Record<AbilityKey, number>,
  character: CharacterState,
  classId: string
): { max: number; dieSize?: DieSize } {
  const idx = Math.max(0, Math.min(19, classLevel - 1));
  let max = 0;
  if (pool.maxByLevel) {
    max = pool.maxByLevel[idx] ?? 0;
  } else if (pool.maxFormula) {
    max = evalPoolFormula(pool.maxFormula, classLevel, pb, modifiers, pool.minMax ?? 0);
  }

  let dieSize: DieSize | undefined = pool.dieSize;
  if (pool.dieByLevel) {
    dieSize = pool.dieByLevel[idx];
  }

  // Hunter Lone Wolf grants +1 Focus Die at Lv6 and Lv14
  if (classId === 'hunter' && pool.id === 'focus_dice' && max > 0) {
    const hunterEntry = character.classes.find((c) => c.classId === 'hunter');
    const isLoneWolf = hunterEntry?.selectedOptions?.hunting_tactics?.includes('lone_wolf');
    if (isLoneWolf) {
      if (classLevel >= 6) max += 1;
      if (classLevel >= 14) max += 1;
    }
  }

  // Death Knight Rune Damage scales: 1d8 (Lv1..6) -> 2d8 (Lv7..14) -> 3d8 (Lv15..20)
  return { max, dieSize };
}

export function buildResourcePools(
  character: CharacterState,
  modifiers: Record<AbilityKey, number>,
  pb: number
): ResolvedResourcePool[] {
  const pools: ResolvedResourcePool[] = [];

  for (const entry of character.classes) {
    const cls = getClassById(entry.classId);
    if (!cls || entry.level <= 0) continue;

    for (const def of cls.resourcePools) {
      if (def.subclassOnly && (!entry.specializationId || !def.subclassOnly.includes(entry.specializationId))) {
        continue;
      }
      const { max, dieSize } = resolvePoolMax(def, entry.level, pb, modifiers, character, cls.id);
      if (max <= 0) continue;

      const stored = character.resourceCurrent[def.id];
      const defaultVal = def.clearsOutOfCombat ? 0 : max;
      const current = typeof stored === 'number' ? Math.max(0, Math.min(max, stored)) : defaultVal;

      let extraNote = def.description;
      if (cls.id === 'death_knight' && def.id === 'runes') {
        const dkRow = getProgressionByClassId('death_knight')?.levels[entry.level - 1];
        const runeDice = dkRow?.runeDamageDice ?? 1;
        extraNote = `Rune Damage: ${runeDice}d8. ${def.description}`;
      }

      pools.push({
        id: def.id,
        name: def.name,
        kind: def.kind,
        max,
        current,
        ...(dieSize ? { dieSize } : {}),
        recharge: def.recharge,
        clearsOutOfCombat: def.clearsOutOfCombat,
        description: extraNote,
      });
    }
  }

  // Custom resource pools added on the sheet
  for (const cr of character.customResources ?? []) {
    if (cr.max <= 0) continue;
    pools.push({
      id: cr.id,
      name: cr.name,
      kind: cr.dieSize ? 'dice' : 'uses',
      max: cr.max,
      current: Math.max(0, Math.min(cr.max, cr.current)),
      ...(cr.dieSize ? { dieSize: cr.dieSize } : {}),
      recharge: cr.recharge,
      description: cr.description ?? 'Custom resource pool.',
    });
  }

  return pools;
}

function rechargeItemsAndCustomResources(
  character: CharacterState,
  restScope: 'short' | 'long' | 'dawn'
): Pick<CharacterState, 'customResources' | 'customItems'> {
  const nextCustomResources = (character.customResources ?? []).map((cr) => {
    const matches =
      (restScope === 'short' && cr.recharge === 'short') ||
      (restScope === 'long' && (cr.recharge === 'short' || cr.recharge === 'long'));
    return matches ? { ...cr, current: cr.max } : cr;
  });

  const nextCustomItems = (character.customItems ?? []).map((item) => {
    let nextCharges = item.charges;
    if (nextCharges) {
      const rule = nextCharges.rechargeRule;
      const shouldFill =
        (restScope === 'short' && rule === 'short') ||
        (restScope === 'long' && (rule === 'short' || rule === 'long' || rule === 'dawn')) ||
        (restScope === 'dawn' && rule === 'dawn');
      if (shouldFill) {
        nextCharges = { ...nextCharges, current: nextCharges.max };
      }
    }

    const nextGrantedSpells = item.grantedSpells?.map((gs) => {
      if (typeof gs.usesMax !== 'number') return gs;
      const rule = gs.recharge;
      const shouldFill =
        (restScope === 'short' && rule === 'short') ||
        (restScope === 'long' && (rule === 'short' || rule === 'long' || rule === 'dawn')) ||
        (restScope === 'dawn' && rule === 'dawn');
      return shouldFill ? { ...gs, usesRemaining: gs.usesMax } : gs;
    });

    const nextUpgrades = item.upgrades?.map((up) => {
      if (typeof up.maxUses !== 'number') return up;
      const rule = up.recharge ?? 'none';
      const shouldFill =
        (restScope === 'short' && rule === 'short') ||
        (restScope === 'long' && (rule === 'short' || rule === 'long' || rule === 'dawn')) ||
        (restScope === 'dawn' && rule === 'dawn');
      return shouldFill ? { ...up, currentUses: up.maxUses } : up;
    });

    return {
      ...item,
      ...(nextCharges ? { charges: nextCharges } : {}),
      ...(nextGrantedSpells ? { grantedSpells: nextGrantedSpells } : {}),
      ...(nextUpgrades ? { upgrades: nextUpgrades } : {}),
    };
  });

  return {
    customResources: nextCustomResources,
    customItems: nextCustomItems,
  };
}

export function applyShortRest(
  character: CharacterState,
  pools: ResolvedResourcePool[],
  hitDiceToSpend: Partial<Record<DieSize, number>> = {},
  hpHealedFromHitDice = 0,
  maxHp = character.currentHp
): CharacterState {
  const nextResourceCurrent = { ...character.resourceCurrent };
  for (const p of pools) {
    if (p.recharge === 'short' || p.recharge === 'short_or_long') {
      if (p.id === 'runes') {
        // Death Knight Runic Power: regain 1 expended rune on Short Rest
        nextResourceCurrent[p.id] = Math.min(p.max, p.current + 1);
      } else {
        nextResourceCurrent[p.id] = p.max;
      }
    } else if (p.id === 'arcane_brilliance') {
      const mageEntry = character.classes.find((c) => c.classId === 'mage');
      if (mageEntry && mageEntry.level >= 11) {
        nextResourceCurrent[p.id] = Math.min(p.max, p.current + 1);
      }
    } else if (p.id === 'faith_points') {
      const priestEntry = character.classes.find((c) => c.classId === 'priest');
      if (priestEntry && priestEntry.level >= 20) {
        nextResourceCurrent[p.id] = Math.min(p.max, p.current + 4);
      }
    }
  }

  const nextHitDiceUsed = { ...character.hitDiceUsed };
  for (const [die, count] of Object.entries(hitDiceToSpend)) {
    if (typeof count === 'number' && count > 0) {
      const k = die as DieSize;
      nextHitDiceUsed[k] = (nextHitDiceUsed[k] ?? 0) + count;
    }
  }

  const { customResources, customItems } = rechargeItemsAndCustomResources(character, 'short');

  return {
    ...character,
    currentHp: Math.min(maxHp, character.currentHp + Math.max(0, hpHealedFromHitDice)),
    hitDiceUsed: nextHitDiceUsed,
    pactSlotsUsed: 0, // Warlock Pact Magic recovers on Short Rest
    resourceCurrent: nextResourceCurrent,
    ...(character.customResources ? { customResources } : {}),
    ...(character.customItems ? { customItems } : {}),
    updatedAt: new Date().toISOString(),
  };
}

export function applyLongRest(
  character: CharacterState,
  pools: ResolvedResourcePool[],
  maxHp: number,
  hitDiceMax: Record<DieSize, number>
): CharacterState {
  const nextResourceCurrent = { ...character.resourceCurrent };
  for (const p of pools) {
    if (p.recharge === 'short' || p.recharge === 'short_or_long' || p.recharge === 'long') {
      nextResourceCurrent[p.id] = p.max;
    }
  }

  // Recover half total Hit Dice (or ALL if Troll Superior Regeneration feat)
  const hasSuperiorRegen = character.featIds.includes('superior_regeneration');
  const totalMaxHd = Object.values(hitDiceMax).reduce((a, b) => a + b, 0);
  let toRecover = hasSuperiorRegen ? totalMaxHd : Math.max(1, Math.floor(totalMaxHd / 2));

  const nextHitDiceUsed = { ...character.hitDiceUsed };
  for (const die of ['d12', 'd10', 'd8', 'd6', 'd4'] as DieSize[]) {
    const used = nextHitDiceUsed[die] ?? 0;
    if (used > 0 && toRecover > 0) {
      const dec = Math.min(used, toRecover);
      nextHitDiceUsed[die] = used - dec;
      toRecover -= dec;
    }
  }

  const { customResources, customItems } = rechargeItemsAndCustomResources(character, 'long');

  return {
    ...character,
    currentHp: maxHp,
    tempHp: 0,
    deathSaves: { successes: 0, failures: 0 },
    hitDiceUsed: nextHitDiceUsed,
    spellSlotsUsed: {},
    pactSlotsUsed: 0,
    exhaustionLevel: Math.max(0, character.exhaustionLevel - 1),
    resourceCurrent: nextResourceCurrent,
    ...(character.customResources ? { customResources } : {}),
    ...(character.customItems ? { customItems } : {}),
    updatedAt: new Date().toISOString(),
  };
}

export function applyDawnRecharge(character: CharacterState): CharacterState {
  const { customResources, customItems } = rechargeItemsAndCustomResources(character, 'dawn');
  return {
    ...character,
    ...(character.customResources ? { customResources } : {}),
    ...(character.customItems ? { customItems } : {}),
    updatedAt: new Date().toISOString(),
  };
}

export function applyEndCombat(character: CharacterState, pools: ResolvedResourcePool[]): CharacterState {
  const nextResourceCurrent = { ...character.resourceCurrent };
  for (const p of pools) {
    if (p.clearsOutOfCombat) {
      nextResourceCurrent[p.id] = 0;
    }
  }
  return {
    ...character,
    resourceCurrent: nextResourceCurrent,
    updatedAt: new Date().toISOString(),
  };
}
