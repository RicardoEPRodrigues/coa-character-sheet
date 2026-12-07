import type {
  AbilityKey,
  CharacterState,
  CustomModifier,
  DerivedCharacterStats,
  HeirloomUpgrade,
  WeaponAttackEntry,
} from '../types/index.js';
import type { EvaluatedConditions } from './conditions.js';
import {
  getClassById,
  getItemById,
  getProgressionByClassId,
} from './dataLoader.js';
import { applyNumericModifiers, collectModifierStrings } from './modifiers.js';

const MULTICLASS_CASTER_SLOTS: number[][] = [
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

export function computeWeaponMasteryDc(abilityMod: number, pb: number): number {
  return 8 + abilityMod + pb;
}

export function computeHeirloomSpiritSpent(upgrades?: HeirloomUpgrade[]): number {
  if (!Array.isArray(upgrades)) return 0;
  return upgrades.reduce((sum, u) => sum + Math.max(0, Number(u.spiritCost) || 0), 0);
}

export function computeWeaponAttacks(
  character: CharacterState,
  modifiers: Record<AbilityKey, number>,
  pb: number,
  conds: EvaluatedConditions,
  activeMods?: CustomModifier[]
): WeaponAttackEntry[] {
  const entries: WeaponAttackEntry[] = [];
  const hasTwinbladeMaster = character.featIds.includes('twinblade_master');
  const monkEntry = character.classes.find((c) => c.classId === 'monk');
  const monkMartialDie = monkEntry
    ? getProgressionByClassId('monk')?.levels[monkEntry.level - 1]?.martialArtsDie
    : undefined;

  const globalAtkBonus = applyNumericModifiers(0, activeMods, 'attackBonus');
  const globalDmgBonus = applyNumericModifiers(0, activeMods, 'damageBonus');
  const globalExtraDice = activeMods ? collectModifierStrings(activeMods, 'extraDamageDice').map((x) => x.value) : [];

  for (const inv of character.inventory) {
    if (!inv.equipped) continue;
    const item = getItemById(inv.itemId);
    if (!item || item.category !== 'weapon') continue;

    const props = item.properties ?? [];
    const isRanged = item.subcategory?.includes('Ranged') ?? false;
    const isFinesse = props.includes('Finesse') || (item.id === 'twinblade' && hasTwinbladeMaster);
    const isMonkWeapon =
      Boolean(monkEntry) &&
      !props.includes('Two-Handed') &&
      !props.includes('Heavy') &&
      (item.subcategory === 'Simple Melee' || item.id === 'shortsword');

    let abilityMod: number;
    if (isRanged && !props.includes('Thrown')) {
      abilityMod = modifiers.dex;
    } else if (isFinesse || isMonkWeapon) {
      abilityMod = Math.max(modifiers.str, modifiers.dex);
    } else {
      abilityMod = modifiers.str;
    }

    const attackBonus = pb + abilityMod + globalAtkBonus;
    const isFirearm = Boolean(item.isFirearm);
    // Strict CoA Firearm Rule: Do NOT add ability modifier to firearm damage rolls
    const addsMod = isFirearm ? false : (item.addsAbilityModToDamage ?? true);
    const dieSides = (d?: string) => {
      const m = d?.match(/^\d+d(\d+)$/i);
      return m ? Number(m[1]) : 4;
    };
    const dmgDice =
      isMonkWeapon && monkMartialDie && dieSides(monkMartialDie) > dieSides(item.damageDice)
        ? monkMartialDie
        : item.damageDice ?? '1d4';

    const flatDmg = (addsMod ? abilityMod : 0) + globalDmgBonus;
    const modSign = flatDmg >= 0 ? `+ ${flatDmg}` : `- ${Math.abs(flatDmg)}`;
    let damageExpression = flatDmg !== 0 ? `${dmgDice} ${modSign}` : dmgDice;
    if (globalExtraDice.length > 0) {
      damageExpression += ` + ${globalExtraDice.join(' + ')}`;
    }
    if (conds.weaponDamageMultiplier !== 1) {
      damageExpression += ` (×${conds.weaponDamageMultiplier} Blood Plague)`;
    }

    const notes: string[] = [];
    if (isFirearm) notes.push('Firearm: no ability mod to damage; 2 sp/shot');
    if (item.id === 'blunderbuss') notes.push('Half range (≤20 ft.): 2d8 piercing');
    if (item.id === 'pistol') notes.push('TWF bonus attack: -2 damage (min 1)');
    if (item.returning) notes.push('Returning');
    if (item.id === 'twinblade') notes.push(hasTwinbladeMaster ? 'Versatile (2d6)' : 'BA off-hand: 1d4 slashing');
    if (item.id === 'warclaw') notes.push('Hand counts empty for spells/objects');

    entries.push({
      instanceId: inv.instanceId,
      itemId: item.id,
      name: inv.customName ?? item.name,
      attackBonus,
      damageExpression,
      damageType: item.damageType ?? 'slashing',
      isFirearm,
      addsAbilityModToDamage: addsMod,
      rangeLabel: item.rangeNormal ? `${item.rangeNormal}/${item.rangeLong} ft.` : props.includes('Reach') ? '10 ft.' : '5 ft.',
      notes,
      ...(globalExtraDice.length > 0 ? { extraDamageDice: globalExtraDice } : {}),
    });
  }

  // Equipped custom items, Artifacts & Heirloom weapons
  for (const cItem of character.customItems ?? []) {
    if (!cItem.equipped || !cItem.damageDice) continue;
    const isRanged = Boolean(cItem.rangeLabel && !cItem.rangeLabel.includes('5 ft'));
    const bestAttackAbility: AbilityKey = isRanged
      ? modifiers.dex >= modifiers.str
        ? 'dex'
        : 'str'
      : modifiers.str >= modifiers.dex
        ? 'str'
        : 'dex';
    const attackAbility: AbilityKey = cItem.weaponMastery?.ability ?? bestAttackAbility;
    const abilityMod = modifiers[attackAbility];
    const attackBonus = pb + abilityMod + globalAtkBonus;
    const isFirearm = Boolean(cItem.isFirearm);
    const flatDmg = (isFirearm ? 0 : abilityMod) + globalDmgBonus;
    const modSign = flatDmg >= 0 ? `+ ${flatDmg}` : `- ${Math.abs(flatDmg)}`;
    let damageExpression = flatDmg !== 0 ? `${cItem.damageDice} ${modSign}` : cItem.damageDice;
    if (globalExtraDice.length > 0) {
      damageExpression += ` + ${globalExtraDice.join(' + ')}`;
    }
    if (conds.weaponDamageMultiplier !== 1) {
      damageExpression += ` (×${conds.weaponDamageMultiplier} Blood Plague)`;
    }

    const notes: string[] = [];
    if (cItem.weaponProperties?.trim()) {
      notes.push(cItem.weaponProperties.trim());
    }
    if (cItem.requiresAttunement) {
      notes.push(cItem.attuned ? 'Attuned' : 'Requires Attunement');
    }
    if (isFirearm) notes.push('Firearm rule: no ability mod to damage');

    const isHeirloom = Boolean(
      cItem.isHeirloom || cItem.rarity === 'heirloom' || cItem.category === 'heirloom'
    );

    const masteryName = cItem.weaponMastery?.name?.trim();
    let mastery: WeaponAttackEntry['mastery'];
    if (masteryName) {
      const dc = computeWeaponMasteryDc(modifiers[attackAbility], pb);
      const saveAbility = cItem.weaponMastery?.saveAbility;
      const formattedLabel = saveAbility
        ? `${masteryName} — ${saveAbility.toUpperCase()} Save DC ${dc}`
        : `${masteryName} — DC ${dc}`;
      mastery = {
        name: masteryName,
        dc,
        ability: attackAbility,
        ...(saveAbility ? { saveAbility } : {}),
        ...(cItem.weaponMastery?.notes?.trim() ? { notes: cItem.weaponMastery.notes.trim() } : {}),
        formattedLabel,
      };
    }

    entries.push({
      instanceId: cItem.id,
      itemId: cItem.id,
      name: cItem.name,
      attackBonus,
      damageExpression,
      damageType: cItem.damageType ?? 'slashing',
      isFirearm,
      addsAbilityModToDamage: !isFirearm,
      rangeLabel: cItem.rangeLabel ?? '5 ft.',
      notes,
      rarity: cItem.rarity,
      charges: cItem.charges,
      isCustomItem: true,
      ...(isHeirloom ? { isHeirloom: true } : {}),
      ...(cItem.weaponProperties?.trim() ? { weaponProperties: cItem.weaponProperties.trim() } : {}),
      ...(mastery ? { mastery } : {}),
      ...(globalExtraDice.length > 0 ? { extraDamageDice: globalExtraDice } : {}),
    });
  }

  return entries;
}

export function computeSpellcasting(
  character: CharacterState,
  modifiers: Record<AbilityKey, number>,
  pb: number,
  activeMods?: CustomModifier[]
): DerivedCharacterStats['spellcasting'] {
  const castingClasses: string[] = [];
  let primaryAbility: AbilityKey | undefined;
  let maxEffectiveCasterLevel = 0;
  let totalMulticlassCasterLevel = 0;
  let pactSlotsMax = 0;
  let pactSlotLevel = 0;

  const slotEligibleEntries: { classId: string; level: number; specId?: string; effectiveType: string }[] = [];

  for (const entry of character.classes) {
    const cls = getClassById(entry.classId);
    if (!cls) continue;
    const override = entry.specializationId ? cls.spellcasting.subclassOverrides?.[entry.specializationId] : undefined;
    const effectiveType = override ? override.type : cls.spellcasting.type;
    const ability = override?.ability ?? cls.spellcasting.ability;

    if (effectiveType === 'none') continue;
    castingClasses.push(cls.name);
    if (!primaryAbility) primaryAbility = ability;

    if (effectiveType === 'pact') {
      const row = getProgressionByClassId(entry.classId)?.levels[entry.level - 1];
      pactSlotsMax = row?.pactSlots ?? 0;
      pactSlotLevel = row?.pactSlotLevel ?? 0;
    } else if (effectiveType === 'full') {
      slotEligibleEntries.push({ classId: entry.classId, level: entry.level, specId: entry.specializationId, effectiveType });
      totalMulticlassCasterLevel += entry.level;
      maxEffectiveCasterLevel = Math.max(maxEffectiveCasterLevel, entry.level);
    } else if (effectiveType === 'half') {
      slotEligibleEntries.push({ classId: entry.classId, level: entry.level, specId: entry.specializationId, effectiveType });
      totalMulticlassCasterLevel += Math.floor(entry.level / 2);
    } else if (effectiveType === 'third_custom') {
      slotEligibleEntries.push({ classId: entry.classId, level: entry.level, specId: entry.specializationId, effectiveType });
      totalMulticlassCasterLevel += Math.floor(entry.level / 3);
    }
  }

  const spellSlotsMax: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0, 9: 0 };

  if (slotEligibleEntries.length === 1) {
    const only = slotEligibleEntries[0];
    const prog = getProgressionByClassId(only.classId);
    const overrideGrid = only.specId ? prog?.subclassSlotOverrides?.[only.specId]?.spellSlotsByLevel : undefined;
    const slotsArr = overrideGrid ? overrideGrid[only.level - 1] : prog?.levels[only.level - 1]?.spellSlots;
    if (slotsArr) {
      for (let i = 0; i < 9; i++) {
        spellSlotsMax[i + 1] = slotsArr[i] ?? 0;
      }
    }
  } else if (slotEligibleEntries.length > 1 && totalMulticlassCasterLevel > 0) {
    const clamped = Math.min(20, totalMulticlassCasterLevel);
    const mcArr = MULTICLASS_CASTER_SLOTS[clamped - 1];
    for (let i = 0; i < 9; i++) {
      spellSlotsMax[i + 1] = mcArr[i] ?? 0;
    }
  }

  // Racial Trait DC: standard 8 + CON/best mental mod + PB, or CoA variant 12 + PB
  const racialAbilityMod = Math.max(modifiers.con, modifiers.wis, modifiers.cha, modifiers.int);
  const racialTraitDc = character.useRacialDcVariant12PlusPb ? 12 + pb : 8 + pb + racialAbilityMod;

  if (!primaryAbility) {
    return {
      hasSpellcasting: false,
      castingClasses,
      spellSaveDcOverridden: false,
      spellAttackOverridden: false,
      racialTraitDc,
      spellSlotsMax,
      pactSlotsMax,
      pactSlotLevel,
    };
  }

  const autoSaveDc = applyNumericModifiers(8 + pb + modifiers[primaryAbility], activeMods, 'spellSaveDc');
  const autoAtkBonus = applyNumericModifiers(pb + modifiers[primaryAbility], activeMods, 'spellAttackBonus');

  const spellSaveDcOverridden = typeof character.manualOverrides.spellSaveDc === 'number';
  const spellAttackOverridden = typeof character.manualOverrides.spellAttackBonus === 'number';

  return {
    hasSpellcasting: true,
    castingClasses,
    primaryAbility,
    spellSaveDc: spellSaveDcOverridden ? character.manualOverrides.spellSaveDc : autoSaveDc,
    spellAttackBonus: spellAttackOverridden ? character.manualOverrides.spellAttackBonus : autoAtkBonus,
    spellSaveDcOverridden,
    spellAttackOverridden,
    racialTraitDc,
    spellSlotsMax,
    pactSlotsMax,
    pactSlotLevel,
  };
}
