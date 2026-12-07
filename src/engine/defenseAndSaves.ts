import {
  ABILITIES,
  SKILL_ABILITY_MAP,
  SKILLS,
  type AbilityKey,
  type CharacterState,
  type CustomModifier,
  type DieSize,
  type SkillKey,
  type SkillProficiencyLevel,
} from '../types/index.js';
import type { EvaluatedConditions } from './conditions.js';
import {
  getClassById,
  getFeatById,
  getItemById,
  getProgressionByClassId,
  getRaceById,
  getSpecialHeritageById,
  getSubraceById,
} from './dataLoader.js';
import { applyNumericModifiers } from './modifiers.js';

export function computeMaxHp(
  character: CharacterState,
  conMod: number,
  conds: EvaluatedConditions,
  activeMods?: CustomModifier[]
): { maxHp: number; maxHpOverridden: boolean; hitDiceMax: Record<DieSize, number> } {
  const hitDiceMax: Record<DieSize, number> = { d4: 0, d6: 0, d8: 0, d10: 0, d12: 0 };

  // Racial & Feat per-level HP bonuses (e.g., Mulgore Tauren Endurance +1/lvl, Tough +2/lvl)
  const race = getRaceById(character.raceId);
  const specialHeritage = getSpecialHeritageById(character.specialHeritageId);
  const subrace = specialHeritage ? undefined : getSubraceById(character.raceId, character.subraceId);

  let perLevelBonus = (race?.hpPerLevelBonus ?? 0) + (subrace?.hpPerLevelBonus ?? 0);
  for (const fid of character.featIds) {
    perLevelBonus += getFeatById(fid)?.hpPerLevelBonus ?? 0;
  }

  // Evoker v1.9 Obsidian Scales adds +1/lvl if taken
  if (character.featIds.includes('evokers_legacy_v19')) {
    perLevelBonus += 1;
  }

  let totalLevel = 0;
  let classAndConHp = 0;

  let levelCursor = 0;
  for (const entry of character.classes) {
    const cls = getClassById(entry.classId);
    if (!cls || entry.level <= 0) continue;
    const dieKey = `d${cls.hitDie}` as DieSize;
    hitDiceMax[dieKey] += entry.level;
    const avgPerLevel = cls.hitDie / 2 + 1;

    for (let i = 0; i < entry.level; i++) {
      const dieGain =
        levelCursor === 0
          ? cls.hitDie
          : typeof character.hpRolls[levelCursor] === 'number' && character.hpRolls[levelCursor] > 0
            ? character.hpRolls[levelCursor]
            : avgPerLevel;
      // Official 5e rule: each level gain with CON modifier has a minimum of 1 HP before Tough/racial bonuses
      classAndConHp += Math.max(1, dieGain + conMod) + perLevelBonus;
      levelCursor++;
    }
    totalLevel += entry.level;
  }

  if (totalLevel === 0) {
    totalLevel = 1;
    classAndConHp = Math.max(1, 8 + conMod) + perLevelBonus;
  }

  const rawMax = Math.max(totalLevel, classAndConHp);
  const modifiedMax = applyNumericModifiers(rawMax, activeMods, 'maxHp');
  const afterConditions = Math.max(1, Math.floor(modifiedMax * conds.maxHpMultiplier));

  if (typeof character.manualOverrides.maxHp === 'number') {
    return { maxHp: character.manualOverrides.maxHp, maxHpOverridden: true, hitDiceMax };
  }
  return { maxHp: afterConditions, maxHpOverridden: false, hitDiceMax };
}

export function computeArmorClass(
  character: CharacterState,
  modifiers: Record<AbilityKey, number>,
  strScore: number,
  activeMods?: CustomModifier[]
): {
  armorClass: number;
  acFormulaUsed: string;
  acOverridden: boolean;
  heavyArmorSpeedPenalty: boolean;
  armorStealthDisadvantage: boolean;
  equippedArmorName?: string;
  isUnarmoredNoShield: boolean;
} {
  let equippedArmor:
    | {
        name: string;
        armorType?: string;
        baseAc?: number;
        dexCap?: number | null;
        strRequirement?: number;
        stealthDisadvantage?: boolean;
      }
    | undefined;
  let equippedShield: { name: string; baseAc?: number } | undefined;
  let equippedWarglaives = 0;
  let equippedTwinblade2H = false;

  for (const inv of character.inventory) {
    if (!inv.equipped) continue;
    const item = getItemById(inv.itemId);
    if (!item) continue;
    if (item.category === 'armor' && (!equippedArmor || (item.baseAc ?? 0) > (equippedArmor.baseAc ?? 0))) {
      equippedArmor = item;
    } else if (item.category === 'shield') {
      equippedShield = item;
    } else if (item.id === 'warglaive') {
      equippedWarglaives += Math.min(2, inv.quantity);
    } else if (item.id === 'twinblade') {
      equippedTwinblade2H = true;
    }
  }

  for (const cItem of character.customItems ?? []) {
    if (!cItem.equipped) continue;
    if (cItem.category === 'armor' && typeof cItem.baseAc === 'number') {
      if (!equippedArmor || cItem.baseAc > (equippedArmor.baseAc ?? 0)) {
        equippedArmor = {
          name: cItem.name,
          armorType: cItem.armorType ?? 'medium',
          baseAc: cItem.baseAc,
          dexCap: cItem.dexCap,
        };
      }
    } else if (cItem.category === 'shield') {
      const sAc = cItem.baseAc ?? 2;
      if (!equippedShield || sAc > (equippedShield.baseAc ?? 0)) {
        equippedShield = { name: cItem.name, baseAc: sAc };
      }
    }
  }

  const shieldBonus = equippedShield ? equippedShield.baseAc ?? 2 : 0;
  let miscAcBonus = 0;
  if (character.featIds.includes('glaive_master') && equippedWarglaives >= 2) {
    miscAcBonus += 1;
  }
  if (character.featIds.includes('twinblade_master') && equippedTwinblade2H && !equippedShield) {
    miscAcBonus += 1;
  }

  const candidates: { ac: number; label: string }[] = [];

  if (equippedArmor) {
    const dexPart =
      equippedArmor.dexCap === null || equippedArmor.dexCap === undefined
        ? modifiers.dex
        : equippedArmor.dexCap === 0
          ? 0
          : Math.min(modifiers.dex, equippedArmor.dexCap);
    candidates.push({
      ac: (equippedArmor.baseAc ?? 10) + dexPart + shieldBonus + miscAcBonus,
      label: `${equippedArmor.name}${equippedShield ? ' + Shield' : ''}`,
    });
  } else {
    candidates.push({
      ac: 10 + modifiers.dex + shieldBonus + miscAcBonus,
      label: `Unarmored (10 + DEX${equippedShield ? ' + Shield' : ''})`,
    });

    // Class Unarmored Defense
    for (const c of character.classes) {
      if (c.classId === 'monk' && !equippedShield) {
        candidates.push({ ac: 10 + modifiers.dex + modifiers.wis + miscAcBonus, label: 'Monk Unarmored Defense (10 + DEX + WIS)' });
      }
      if (c.classId === 'demon_hunter' && !equippedShield) {
        candidates.push({ ac: 10 + modifiers.dex + modifiers.con + miscAcBonus, label: 'Demon Hunter Unarmored Defense (10 + DEX + CON)' });
      }
      if (c.classId === 'shaman' && c.specializationId === 'enhancement' && c.level >= 3) {
        candidates.push({ ac: 10 + modifiers.dex + modifiers.wis + shieldBonus + miscAcBonus, label: 'Enhancement Shaman (10 + DEX + WIS)' });
      }
    }

    // Feat Unarmored Formulas (Tauren Strength of the Earth Mother, Felsworn Greater Corruption, Pandaren Rotund Defense, Priest's Zeal Inner Fire)
    if (character.featIds.includes('strength_of_the_earth_mother')) {
      candidates.push({ ac: 13 + modifiers.con + shieldBonus + miscAcBonus, label: 'Strength of the Earth Mother (13 + CON)' });
    }
    if (character.featIds.includes('greater_corruption')) {
      candidates.push({ ac: 13 + modifiers.con + shieldBonus + miscAcBonus, label: 'Greater Corruption (13 + CON)' });
    }
    if (character.featIds.includes('rotund_defense')) {
      candidates.push({ ac: 10 + modifiers.dex + modifiers.con + shieldBonus + miscAcBonus, label: 'Rotund Defense (10 + DEX + CON)' });
    }
    if (character.featIds.includes('priests_zeal_v19') && !equippedShield) {
      candidates.push({ ac: 14 + modifiers.cha + miscAcBonus, label: 'Inner Fire (14 + CHA)' });
    }
  }

  candidates.sort((a, b) => b.ac - a.ac);
  const best = candidates[0];
  const finalAc = applyNumericModifiers(best.ac, activeMods, 'ac');

  const race = getRaceById(character.raceId);
  const heavyArmorSpeedPenalty =
    Boolean(equippedArmor?.armorType === 'heavy') &&
    Boolean(equippedArmor?.strRequirement && strScore < equippedArmor.strRequirement) &&
    !race?.heavyArmorSpeedPenaltyImmune;

  const armorStealthDisadvantage = Boolean(equippedArmor?.stealthDisadvantage);
  const isUnarmoredNoShield = !equippedArmor && !equippedShield;

  if (typeof character.manualOverrides.ac === 'number') {
    return {
      armorClass: character.manualOverrides.ac,
      acFormulaUsed: `${best.label} (Overridden)`,
      acOverridden: true,
      heavyArmorSpeedPenalty,
      armorStealthDisadvantage,
      equippedArmorName: equippedArmor?.name,
      isUnarmoredNoShield,
    };
  }
  return {
    armorClass: finalAc,
    acFormulaUsed: finalAc !== best.ac ? `${best.label} + Modifiers` : best.label,
    acOverridden: false,
    heavyArmorSpeedPenalty,
    armorStealthDisadvantage,
    equippedArmorName: equippedArmor?.name,
    isUnarmoredNoShield,
  };
}

export function computeSavingThrows(
  character: CharacterState,
  modifiers: Record<AbilityKey, number>,
  pb: number,
  activeMods?: CustomModifier[]
): Record<AbilityKey, { bonus: number; proficient: boolean; overridden: boolean }> {
  const profSet = new Set<AbilityKey>(character.savingThrowProficiencies);
  character.classes.forEach((entry, idx) => {
    const cls = getClassById(entry.classId);
    if (!cls) return;
    // 5e Multiclassing: starting class grants base saving throw proficiencies; later classes do not
    if (idx === 0) {
      for (const st of cls.savingThrows) profSet.add(st);
    }
    if (cls.savingThrowsAtLevel) {
      for (const [reqLvlStr, list] of Object.entries(cls.savingThrowsAtLevel)) {
        if (entry.level >= Number(reqLvlStr)) {
          for (const st of list) profSet.add(st);
        }
      }
    }
  });

  // Paladin 6th+ Aura of Protection adds CHA mod (min +1) to all saves
  const paladinEntry = character.classes.find((c) => c.classId === 'paladin');
  const paladinAura = paladinEntry && paladinEntry.level >= 6 ? Math.max(1, modifiers.cha) : 0;

  const out = {} as Record<AbilityKey, { bonus: number; proficient: boolean; overridden: boolean }>;
  for (const ab of ABILITIES) {
    const proficient = profSet.has(ab);
    const baseBonus = modifiers[ab] + (proficient ? pb : 0) + paladinAura;
    const autoBonus = applyNumericModifiers(baseBonus, activeMods, `save:${ab}`);
    const ov = character.manualOverrides.savingThrows?.[ab];
    out[ab] = {
      bonus: typeof ov === 'number' ? ov : autoBonus,
      proficient,
      overridden: typeof ov === 'number',
    };
  }
  return out;
}

export function computeSkills(
  character: CharacterState,
  modifiers: Record<AbilityKey, number>,
  pb: number,
  activeMods?: CustomModifier[]
): Record<SkillKey, { bonus: number; proficiency: SkillProficiencyLevel; overridden: boolean }> {
  const isGnome = character.raceId === 'gnome' && (!character.specialHeritageId) && character.subraceId === 'gnomeregan_gnome';

  const customBgSkills =
    character.backgroundId === 'custom'
      ? new Set(character.customBackground?.skillProficiencies ?? [])
      : null;

  const out = {} as Record<SkillKey, { bonus: number; proficiency: SkillProficiencyLevel; overridden: boolean }>;
  for (const sk of SKILLS) {
    const linked = SKILL_ABILITY_MAP[sk];
    let profLevel: SkillProficiencyLevel = character.skillProficiencies[sk] ?? 0;

    if (profLevel === 0 && customBgSkills?.has(sk)) {
      profLevel = 1;
    }

    // Gnomeregan Gnome Expansive Mind: add half PB (floor) to unproficient INT checks
    if (profLevel === 0 && isGnome && linked === 'int') {
      profLevel = 0.5;
    }

    const pbPart = profLevel === 0.5 ? Math.floor(pb / 2) : profLevel * pb;
    const baseBonus = modifiers[linked] + pbPart;
    const autoBonus = applyNumericModifiers(baseBonus, activeMods, `skill:${sk}`);
    const ov = character.manualOverrides.skills?.[sk];
    out[sk] = {
      bonus: typeof ov === 'number' ? ov : autoBonus,
      proficiency: profLevel,
      overridden: typeof ov === 'number',
    };
  }
  return out;
}

export function computeSpeeds(
  character: CharacterState,
  conds: EvaluatedConditions,
  heavyArmorSpeedPenalty: boolean,
  activeMods?: CustomModifier[],
  isUnarmoredNoShield = true
): { walk: number; climb: number; fly: number; swim: number; walkOverridden: boolean } {
  const race = getRaceById(character.raceId);
  const specialHeritage = getSpecialHeritageById(character.specialHeritageId);
  const subrace = specialHeritage ? undefined : getSubraceById(character.raceId, character.subraceId);

  let walk = (race?.baseSpeed ?? 30) + (subrace?.speedBonus ?? 0);

  // Monk Unarmored Movement (Lv2+, requires no armor and no shield)
  const monkEntry = character.classes.find((c) => c.classId === 'monk');
  if (monkEntry && monkEntry.level >= 2 && isUnarmoredNoShield) {
    const monkRow = getProgressionByClassId('monk')?.levels[monkEntry.level - 1];
    walk += monkRow?.unarmoredMovementFt ?? 0;
  }

  // Swift fighting style feat
  if (character.featIds.includes('swift_v19')) {
    walk += 10;
  }

  if (heavyArmorSpeedPenalty) walk = Math.max(0, walk - 10);

  walk = applyNumericModifiers(walk, activeMods, 'speed');

  if (conds.speedOverride !== null) {
    walk = conds.speedOverride;
  } else {
    walk = Math.floor(walk * conds.speedMultiplier);
  }

  let climb = race?.climbSpeed ?? 0;
  if (subrace?.climbSpeed === 'equal_to_walk') climb = Math.max(climb, walk);
  else if (typeof subrace?.climbSpeed === 'number') climb = Math.max(climb, subrace.climbSpeed);
  if (conds.climbSpeedGranted > 0) climb = Math.max(climb, conds.climbSpeedGranted);

  if (typeof character.manualOverrides.speedWalk === 'number') {
    return { walk: character.manualOverrides.speedWalk, climb, fly: 0, swim: 0, walkOverridden: true };
  }
  return { walk, climb, fly: 0, swim: 0, walkOverridden: false };
}

export function computeInitiative(
  character: CharacterState,
  dexMod: number,
  activeMods?: CustomModifier[]
): {
  initiative: number;
  initiativeOverridden: boolean;
} {
  let bonus = dexMod;
  if (character.featIds.includes('quick_draw_v19') || character.featIds.includes('quick_draw_v20')) {
    bonus += 2;
  }
  bonus = applyNumericModifiers(bonus, activeMods, 'initiative');
  if (typeof character.manualOverrides.initiative === 'number') {
    return { initiative: character.manualOverrides.initiative, initiativeOverridden: true };
  }
  return { initiative: bonus, initiativeOverridden: false };
}
