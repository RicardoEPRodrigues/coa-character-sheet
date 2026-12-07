import {
  ABILITIES,
  type AbilityKey,
  type CharacterState,
  type CustomModifier,
} from '../types/index.js';
import {
  getRaceById,
  getSpecialHeritageById,
  getSubraceById,
} from './dataLoader.js';
import { applyNumericModifiers } from './modifiers.js';

export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8] as const;

const POINT_BUY_COSTS: Record<number, number> = {
  8: 0,
  9: 1,
  10: 2,
  11: 3,
  12: 4,
  13: 5,
  14: 7,
  15: 9,
};

export function getAbilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function getProficiencyBonus(totalLevel: number): number {
  const clamped = Math.max(1, Math.min(20, Math.floor(totalLevel)));
  return Math.ceil(clamped / 4) + 1;
}

export function getPointBuyCost(scores: Record<AbilityKey, number>): {
  valid: boolean;
  spent: number;
  remaining: number;
  error?: string;
} {
  let spent = 0;
  for (const ab of ABILITIES) {
    const val = scores[ab];
    if (!(val in POINT_BUY_COSTS)) {
      return {
        valid: false,
        spent,
        remaining: 27 - spent,
        error: `Ability ${ab.toUpperCase()} (${val}) must be between 8 and 15 for Point Buy.`,
      };
    }
    spent += POINT_BUY_COSTS[val];
  }
  if (spent > 27) {
    return {
      valid: false,
      spent,
      remaining: 27 - spent,
      error: `Point Buy total (${spent}) exceeds 27 points.`,
    };
  }
  return { valid: true, spent, remaining: 27 - spent };
}

export function validateStandardArray(scores: Record<AbilityKey, number>): boolean {
  const sortedInput = ABILITIES.map((ab) => scores[ab]).sort((a, b) => b - a);
  return sortedInput.every((v, idx) => v === STANDARD_ARRAY[idx]);
}

export function roll4d6DropLowest(rng: () => number = Math.random): Record<AbilityKey, number> {
  const rollOne = () => {
    const dice = Array.from({ length: 4 }, () => Math.floor(rng() * 6) + 1);
    dice.sort((a, b) => a - b);
    return dice[1] + dice[2] + dice[3];
  };
  return {
    str: rollOne(),
    dex: rollOne(),
    con: rollOne(),
    int: rollOne(),
    wis: rollOne(),
    cha: rollOne(),
  };
}

function addBonusMap(
  target: Record<AbilityKey, number>,
  bonuses?: Partial<Record<AbilityKey, number>>
): void {
  if (!bonuses) return;
  for (const ab of ABILITIES) {
    const delta = bonuses[ab];
    if (typeof delta === 'number' && !Number.isNaN(delta)) {
      target[ab] += delta;
    }
  }
}

export function computeAbilityScores(
  character: CharacterState,
  activeMods?: CustomModifier[]
): {
  abilities: Record<AbilityKey, number>;
  modifiers: Record<AbilityKey, number>;
  overriddenAbilities: AbilityKey[];
} {
  const scores: Record<AbilityKey, number> = { ...character.baseAbilities };

  const race = getRaceById(character.raceId);
  const specialHeritage = getSpecialHeritageById(character.specialHeritageId);
  const subrace = specialHeritage ? undefined : getSubraceById(character.raceId, character.subraceId);

  if (character.useTashaCustomOrigin) {
    if (character.tashaAsi) {
      addBonusMap(scores, character.tashaAsi);
    } else if (race?.asi.tashaDefaultSuggested) {
      addBonusMap(scores, race.asi.tashaDefaultSuggested);
      addBonusMap(scores, subrace?.asi.tashaDefaultSuggested);
      addBonusMap(scores, specialHeritage?.asi.tashaDefaultSuggested);
    }
  } else {
    // Base race ASIs
    if (race?.asi.fixed) {
      addBonusMap(scores, race.asi.fixed);
    } else if (race?.asi.tashaDefaultSuggested && !character.subraceAsiChoices) {
      addBonusMap(scores, race.asi.tashaDefaultSuggested);
    }

    // Subrace or Special Heritage ASIs (mutually exclusive: Special Heritage replaces subrace)
    const activeSubAsi = specialHeritage?.asi ?? subrace?.asi;
    if (activeSubAsi?.fixed) {
      // Northrend Frostborn/Undead rule: if base race gives +2 CON and heritage gives +1 CON, shift +1 elsewhere if chosen
      addBonusMap(scores, activeSubAsi.fixed);
    }
    if (character.subraceAsiChoices) {
      addBonusMap(scores, character.subraceAsiChoices);
    } else if (activeSubAsi?.tashaDefaultSuggested) {
      addBonusMap(scores, activeSubAsi.tashaDefaultSuggested);
    }
  }

  // Optional 5.5e background ASIs if enabled
  if (character.extendedContentEnabled && character.backgroundAsi) {
    addBonusMap(scores, character.backgroundAsi);
  }

  // Level-up ASIs (capped at 20 normally)
  for (const levelBonus of Object.values(character.asiLevels)) {
    for (const ab of ABILITIES) {
      const delta = levelBonus[ab];
      if (typeof delta === 'number' && delta > 0) {
        scores[ab] = Math.min(20, scores[ab] + delta);
      }
    }
  }

  // Feat ASIs
  for (const featBonus of Object.values(character.featAsiChoices)) {
    for (const ab of ABILITIES) {
      const delta = featBonus[ab];
      if (typeof delta === 'number' && delta > 0) {
        scores[ab] = Math.min(20, scores[ab] + delta);
      }
    }
  }

  // Custom Modifiers (items, artifacts, custom features/conditions)
  if (activeMods && activeMods.length > 0) {
    for (const ab of ABILITIES) {
      scores[ab] = applyNumericModifiers(scores[ab], activeMods, `ability:${ab}`);
    }
  }

  // Manual overrides (applied last, exact values preserved)
  const overriddenAbilities: AbilityKey[] = [];
  if (character.manualOverrides.abilities) {
    for (const ab of ABILITIES) {
      const overrideVal = character.manualOverrides.abilities[ab];
      if (typeof overrideVal === 'number' && !Number.isNaN(overrideVal)) {
        scores[ab] = overrideVal;
        overriddenAbilities.push(ab);
      }
    }
  }

  const modifiers = {} as Record<AbilityKey, number>;
  for (const ab of ABILITIES) {
    modifiers[ab] = getAbilityModifier(scores[ab]);
  }

  return { abilities: scores, modifiers, overriddenAbilities };
}
