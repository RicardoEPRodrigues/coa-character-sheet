import type {
  AbilityKey,
  CharacterState,
  CustomModifier,
  GrantedSpellEntry,
  ItemRarity,
  ModifierMode,
  ModifierTarget,
} from '../types/index.js';
import { getSpellById } from './dataLoader.js';

export function isItemModifierActive(
  activeWhen: CustomModifier['activeWhen'],
  equipped: boolean,
  requiresAttunement: boolean,
  attuned: boolean,
  enabled = true
): boolean {
  if (!enabled) return false;
  switch (activeWhen) {
    case 'always':
      return true;
    case 'equipped':
      return equipped;
    case 'attuned':
      return equipped && (!requiresAttunement || attuned);
    case 'toggle':
      return enabled;
    default:
      return true;
  }
}

export function collectActiveModifiers(character: CharacterState): CustomModifier[] {
  const active: CustomModifier[] = [];
  const seenIds = new Set<string>();
  const pushUnique = (mod: CustomModifier, fallbackSource: string) => {
    if (mod.id && seenIds.has(mod.id)) return;
    if (mod.id) seenIds.add(mod.id);
    active.push({
      ...mod,
      sourceLabel: mod.sourceLabel || fallbackSource,
    });
  };

  for (const item of character.customItems ?? []) {
    const canUseAttuned = !item.requiresAttunement || item.attuned;
    for (const mod of item.modifiers ?? []) {
      if (isItemModifierActive(mod.activeWhen, item.equipped, item.requiresAttunement, item.attuned, true)) {
        pushUnique(mod, item.name);
      }
    }
    if (item.equipped && canUseAttuned) {
      for (const trait of item.artifactTraits ?? []) {
        if (!trait.unlocked) continue;
        for (const mod of trait.modifiers ?? []) {
          if (isItemModifierActive(mod.activeWhen, item.equipped, item.requiresAttunement, item.attuned, true)) {
            pushUnique(mod, `${item.name} (${trait.name})`);
          }
        }
      }
    }
  }

  for (const feat of character.customFeatures ?? []) {
    if (feat.active === false) continue;
    for (const mod of feat.modifiers ?? []) {
      pushUnique(mod, feat.name);
    }
  }

  for (const cond of character.customConditions ?? []) {
    if (!cond.active) continue;
    for (const mod of cond.modifiers ?? []) {
      pushUnique(mod, cond.name);
    }
  }

  return active;
}

export function applyNumericModifiers(
  base: number,
  mods: CustomModifier[] | undefined,
  target: ModifierTarget
): number {
  if (!mods || mods.length === 0) return base;
  const matching = mods.filter((m) => m.target === target);
  if (matching.length === 0) return base;

  let val = base;
  let setVal: number | null = null;
  let minVal: number | null = null;
  let addSum = 0;

  for (const m of matching) {
    const num = typeof m.value === 'number' ? m.value : Number(m.value);
    if (Number.isNaN(num)) continue;
    if (m.mode === 'set') {
      setVal = setVal === null ? num : Math.max(setVal, num);
    } else if (m.mode === 'min') {
      minVal = minVal === null ? num : Math.max(minVal, num);
    } else if (m.mode === 'add') {
      addSum += num;
    }
  }

  if (setVal !== null) val = setVal;
  if (minVal !== null) val = Math.max(val, minVal);
  val += addSum;
  return val;
}

export function collectModifierStrings(
  mods: CustomModifier[],
  target: ModifierTarget,
  modeFilter?: ModifierMode
): { value: string; sourceLabel: string }[] {
  const out: { value: string; sourceLabel: string }[] = [];
  for (const m of mods) {
    if (m.target !== target) continue;
    if (modeFilter && m.mode !== modeFilter) continue;
    const str = String(m.value ?? '').trim();
    if (str) {
      out.push({ value: str, sourceLabel: m.sourceLabel });
    }
  }
  return out;
}

export function buildModifierBreakdowns(
  mods: CustomModifier[]
): Record<string, { sourceLabel: string; mode: ModifierMode; value: number | string }[]> {
  const out: Record<string, { sourceLabel: string; mode: ModifierMode; value: number | string }[]> = {};
  for (const m of mods) {
    if (!out[m.target]) out[m.target] = [];
    out[m.target].push({
      sourceLabel: m.sourceLabel,
      mode: m.mode,
      value: m.value,
    });
  }
  return out;
}

export function evaluateModifierRollFlags(mods: CustomModifier[]): {
  attackAdvantage: boolean;
  attackDisadvantage: boolean;
  abilityCheckAdvantage: boolean;
  abilityCheckDisadvantage: boolean;
  saveAdvantage: Set<AbilityKey>;
  saveDisadvantage: Set<AbilityKey>;
} {
  const saveAdvantage = new Set<AbilityKey>();
  const saveDisadvantage = new Set<AbilityKey>();
  let attackAdvantage = false;
  let attackDisadvantage = false;
  let abilityCheckAdvantage = false;
  let abilityCheckDisadvantage = false;

  for (const m of mods) {
    if (m.mode !== 'advantage' && m.mode !== 'disadvantage') continue;
    const isAdv = m.mode === 'advantage';
    if (m.target === 'attackBonus') {
      if (isAdv) attackAdvantage = true;
      else attackDisadvantage = true;
    } else if (m.target.startsWith('skill:') || m.target.startsWith('ability:')) {
      if (isAdv) abilityCheckAdvantage = true;
      else abilityCheckDisadvantage = true;
    } else if (m.target.startsWith('save:')) {
      const ab = m.target.slice(5) as AbilityKey;
      if (isAdv) saveAdvantage.add(ab);
      else saveDisadvantage.add(ab);
    }
  }

  return {
    attackAdvantage,
    attackDisadvantage,
    abilityCheckAdvantage,
    abilityCheckDisadvantage,
    saveAdvantage,
    saveDisadvantage,
  };
}

export interface ResolvedGrantedSpell {
  sourceItemId: string;
  sourceItemName: string;
  sourceRarity: ItemRarity;
  entry: GrantedSpellEntry;
  spellName: string;
  spellLevel: number;
  school: string;
  description: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  damageFormula?: string;
  damageType?: string;
  attackRoll?: boolean;
  fixedAttackBonus?: number;
  fixedSaveDc?: number;
}

export function collectGrantedSpells(character: CharacterState): ResolvedGrantedSpell[] {
  const out: ResolvedGrantedSpell[] = [];
  for (const item of character.customItems ?? []) {
    if (!item.equipped) continue;
    if (item.requiresAttunement && !item.attuned) continue;
    for (const gs of item.grantedSpells ?? []) {
      const sp = gs.spellId ? getSpellById(gs.spellId) : undefined;
      const custom = gs.customSpell;
      const spellName = sp?.name ?? custom?.name;
      if (!spellName) continue;
      out.push({
        sourceItemId: item.id,
        sourceItemName: item.name,
        sourceRarity: item.rarity,
        entry: gs,
        spellName,
        spellLevel: sp?.level ?? custom?.level ?? 1,
        school: sp?.school ?? custom?.school ?? 'Evocation',
        description: sp?.description ?? custom?.description ?? '',
        castingTime: sp?.castingTime ?? custom?.castingTime ?? '1 action',
        range: sp?.range ?? custom?.range ?? '60 feet',
        components: sp?.components ?? custom?.components ?? 'V, S',
        duration: sp?.duration ?? custom?.duration ?? 'Instantaneous',
        concentration: sp?.concentration ?? custom?.concentration ?? false,
        ritual: sp?.ritual ?? custom?.ritual ?? false,
        damageFormula: custom?.damageFormula,
        damageType: custom?.damageType,
        attackRoll: custom?.attackRoll,
        ...(typeof gs.fixedAttackBonus === 'number' ? { fixedAttackBonus: gs.fixedAttackBonus } : {}),
        ...(typeof gs.fixedSaveDc === 'number' ? { fixedSaveDc: gs.fixedSaveDc } : {}),
      });
    }
  }
  return out;
}
