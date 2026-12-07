import type { AbilityKey } from '../types/index.js';
import { getConditionById } from './dataLoader.js';

export interface EvaluatedConditions {
  speedMultiplier: number;
  speedOverride: number | null;
  maxHpMultiplier: number;
  weaponDamageMultiplier: number;
  preventHealing: boolean;
  noReactions: boolean;
  actionOrBonusOnly: boolean;
  attackAdvantage: boolean;
  attackDisadvantage: boolean;
  abilityCheckDisadvantage: boolean;
  saveDisadvantage: Set<AbilityKey>;
  saveAutoFail: Set<AbilityKey>;
  climbSpeedGranted: number;
  darkvisionGranted: number;
  reminders: string[];
}

export function evaluateConditions(
  activeConditionIds: string[],
  exhaustionLevel: number,
  activeFormId: string | undefined,
  isBloodied: boolean
): EvaluatedConditions {
  const result: EvaluatedConditions = {
    speedMultiplier: 1,
    speedOverride: null,
    maxHpMultiplier: 1,
    weaponDamageMultiplier: 1,
    preventHealing: false,
    noReactions: false,
    actionOrBonusOnly: false,
    attackAdvantage: false,
    attackDisadvantage: false,
    abilityCheckDisadvantage: false,
    saveDisadvantage: new Set(),
    saveAutoFail: new Set(),
    climbSpeedGranted: 0,
    darkvisionGranted: 0,
    reminders: [],
  };

  const ids = new Set(activeConditionIds);
  if (activeFormId) ids.add(activeFormId);
  if (isBloodied) ids.add('bloodied');

  for (const cid of ids) {
    const def = getConditionById(cid);
    if (!def) continue;
    for (const r of def.reminders) {
      result.reminders.push(`${def.name}: ${r}`);
    }
    for (const mod of def.modifiers) {
      switch (mod.target) {
        case 'speed_override':
          if (typeof mod.value === 'number') {
            result.speedOverride = result.speedOverride === null ? mod.value : Math.min(result.speedOverride, mod.value);
          }
          break;
        case 'speed_multiplier':
          if (typeof mod.value === 'number') result.speedMultiplier *= mod.value;
          break;
        case 'max_hp_multiplier':
          if (typeof mod.value === 'number') result.maxHpMultiplier *= mod.value;
          break;
        case 'weapon_damage_multiplier':
          if (typeof mod.value === 'number') result.weaponDamageMultiplier *= mod.value;
          break;
        case 'prevent_healing':
          result.preventHealing = true;
          break;
        case 'no_reactions':
          result.noReactions = true;
          break;
        case 'action_or_bonus_only':
          result.actionOrBonusOnly = true;
          break;
        case 'attack_advantage':
          result.attackAdvantage = true;
          break;
        case 'attack_disadvantage':
          result.attackDisadvantage = true;
          break;
        case 'ability_check_disadvantage':
          result.abilityCheckDisadvantage = true;
          break;
        case 'save_disadvantage':
          if (Array.isArray(mod.value)) {
            for (const ab of mod.value) result.saveDisadvantage.add(ab as AbilityKey);
          }
          break;
        case 'save_auto_fail':
          if (Array.isArray(mod.value)) {
            for (const ab of mod.value) result.saveAutoFail.add(ab as AbilityKey);
          }
          break;
        case 'climb_speed_equal':
          if (typeof mod.value === 'number') {
            result.climbSpeedGranted = Math.max(result.climbSpeedGranted, mod.value);
          }
          break;
        case 'darkvision':
          if (typeof mod.value === 'number') {
            result.darkvisionGranted = Math.max(result.darkvisionGranted, mod.value);
          }
          break;
        default:
          break;
      }
    }
  }

  // Standard 5e Exhaustion (1..6)
  const exh = Math.max(0, Math.min(6, Math.floor(exhaustionLevel)));
  if (exh >= 1) {
    result.abilityCheckDisadvantage = true;
    result.reminders.push('Exhaustion 1+: Disadvantage on ability checks');
  }
  if (exh >= 2) {
    result.speedMultiplier *= 0.5;
    result.reminders.push('Exhaustion 2+: Speed halved');
  }
  if (exh >= 3) {
    result.attackDisadvantage = true;
    for (const ab of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as AbilityKey[]) {
      result.saveDisadvantage.add(ab);
    }
    result.reminders.push('Exhaustion 3+: Disadvantage on attacks and saving throws');
  }
  if (exh >= 4) {
    result.maxHpMultiplier *= 0.5;
    result.reminders.push('Exhaustion 4+: Hit point maximum halved');
  }
  if (exh >= 5) {
    result.speedOverride = 0;
    result.reminders.push('Exhaustion 5+: Speed reduced to 0');
  }
  if (exh >= 6) {
    result.reminders.push('Exhaustion 6: Death');
  }

  return result;
}
