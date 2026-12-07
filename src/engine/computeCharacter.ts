import type { CharacterState, DerivedCharacterStats } from '../types/index.js';
import { computeAbilityScores, getProficiencyBonus } from './abilityMath.js';
import { computeSpellcasting, computeWeaponAttacks } from './attacksAndSpells.js';
import { evaluateConditions } from './conditions.js';
import {
  getRaceById,
  getSpecialHeritageById,
  getSubraceById,
} from './dataLoader.js';
import {
  computeArmorClass,
  computeInitiative,
  computeMaxHp,
  computeSavingThrows,
  computeSkills,
  computeSpeeds,
} from './defenseAndSaves.js';
import {
  applyNumericModifiers,
  buildModifierBreakdowns,
  collectActiveModifiers,
  collectGrantedSpells,
  collectModifierStrings,
  evaluateModifierRollFlags,
} from './modifiers.js';
import { buildResourcePools } from './resourcesAndRest.js';

export function computeCharacterStats(character: CharacterState): DerivedCharacterStats {
  const totalLevel = Math.max(
    1,
    character.classes.reduce((sum, c) => sum + c.level, 0)
  );

  const activeMods = collectActiveModifiers(character);
  const autoPb = applyNumericModifiers(getProficiencyBonus(totalLevel), activeMods, 'proficiencyBonus');
  const proficiencyBonusOverridden = typeof character.manualOverrides.proficiencyBonus === 'number';
  const proficiencyBonus = proficiencyBonusOverridden
    ? character.manualOverrides.proficiencyBonus!
    : autoPb;

  const { abilities, modifiers, overriddenAbilities } = computeAbilityScores(character, activeMods);

  // Preliminary HP calculation (without Bloodied) to check Bloodied threshold accurately
  const preConds = evaluateConditions(
    character.activeConditions,
    character.exhaustionLevel,
    character.activeFormId,
    false
  );
  const { maxHp, maxHpOverridden, hitDiceMax } = computeMaxHp(character, modifiers.con, preConds, activeMods);
  const isBloodied = character.currentHp <= Math.floor(maxHp / 2);

  const conds = evaluateConditions(
    character.activeConditions,
    character.exhaustionLevel,
    character.activeFormId,
    isBloodied
  );

  const {
    armorClass,
    acFormulaUsed,
    acOverridden,
    heavyArmorSpeedPenalty,
    armorStealthDisadvantage,
    equippedArmorName,
    isUnarmoredNoShield,
  } = computeArmorClass(
    character,
    modifiers,
    abilities.str,
    activeMods
  );
  const savingThrows = computeSavingThrows(character, modifiers, proficiencyBonus, activeMods);
  const skills = computeSkills(character, modifiers, proficiencyBonus, activeMods);
  const speeds = computeSpeeds(character, conds, heavyArmorSpeedPenalty, activeMods, isUnarmoredNoShield);
  const { initiative, initiativeOverridden } = computeInitiative(character, modifiers.dex, activeMods);

  const autoPassivePerc = applyNumericModifiers(10 + skills.perception.bonus, activeMods, 'passivePerception');
  const passivePerception =
    typeof character.manualOverrides.passivePerception === 'number'
      ? character.manualOverrides.passivePerception
      : autoPassivePerc;
  const passiveInvestigation = 10 + skills.investigation.bonus;
  const passiveInsight = 10 + skills.insight.bonus;

  const race = getRaceById(character.raceId);
  const specialHeritage = getSpecialHeritageById(character.specialHeritageId);
  const subrace = specialHeritage ? undefined : getSubraceById(character.raceId, character.subraceId);

  const size = (!specialHeritage && subrace?.sizeOverride) || race?.size || 'Medium';
  const creatureTypes = [
    ...new Set([...(race?.creatureTypes ?? ['Humanoid']), ...(specialHeritage?.creatureTypesAdded ?? [])]),
  ];

  // Senses (Darkvision / Ultravision)
  let darkvision = race?.darkvision ?? 0;
  if (subrace?.darkvision) darkvision = Math.max(darkvision, subrace.darkvision);
  if (subrace?.darkvisionBonus) darkvision += subrace.darkvisionBonus;
  if (specialHeritage?.darkvision) {
    darkvision = darkvision > 0 && specialHeritage.darkvisionBonus
      ? darkvision + specialHeritage.darkvisionBonus
      : Math.max(darkvision, specialHeritage.darkvision);
  }
  if (conds.darkvisionGranted > 0) darkvision = Math.max(darkvision, conds.darkvisionGranted);

  let ultravision = Math.max(race?.ultravision ?? 0, subrace?.ultravision ?? 0);
  if (character.raceId === 'worgen' && character.subraceId === 'night_elf_worgen' && character.activeFormId === 'worgen_form') {
    ultravision = 120;
  }

  const senses: string[] = [];
  if (ultravision > 0) senses.push(`Ultravision ${ultravision} ft.`);
  else if (darkvision > 0) senses.push(`Darkvision ${darkvision} ft.`);

  // Languages & Resistances / Immunities / Vulnerabilities
  const languages = [
    ...new Set([
      ...(race?.languages ?? []),
      ...(subrace?.languages ?? []),
      ...(specialHeritage?.languages ?? []),
      ...(character.backgroundId === 'custom' ? character.customBackground?.languages ?? [] : []),
      ...character.extraLanguages,
    ]),
  ];

  const modRes = collectModifierStrings(activeMods, 'damageResistance').map((x) => x.value.toLowerCase());
  const modImm = collectModifierStrings(activeMods, 'damageImmunity').map((x) => x.value.toLowerCase());
  const modVul = collectModifierStrings(activeMods, 'damageVulnerability').map((x) => x.value.toLowerCase());

  const resistances = [
    ...new Set([
      ...(race?.resistances ?? []),
      ...(subrace?.resistances ?? []),
      ...(specialHeritage?.resistances ?? []),
      ...modRes,
    ]),
  ];
  const immunities = [...new Set(modImm)];
  const vulnerabilities = [...new Set(modVul)];

  const weaponAttacks = computeWeaponAttacks(character, modifiers, proficiencyBonus, conds, activeMods);
  const spellcasting = computeSpellcasting(character, modifiers, proficiencyBonus, activeMods);
  const resourcePools = buildResourcePools(character, modifiers, proficiencyBonus);

  // Merge custom condition reminders + modifier roll flags
  const extraReminders: string[] = [];
  if (armorStealthDisadvantage) {
    extraReminders.push(`Disadvantage on Stealth checks (${equippedArmorName ?? 'Armor'})`);
  }
  for (const cc of character.customConditions ?? []) {
    if (!cc.active) continue;
    for (const r of cc.reminders ?? []) {
      extraReminders.push(`${cc.name}: ${r}`);
    }
    if ((cc.reminders ?? []).length === 0 && cc.description) {
      extraReminders.push(`${cc.name}: ${cc.description}`);
    }
  }

  const modRollFlags = evaluateModifierRollFlags(activeMods);
  const mergedSaveDis = new Set([...conds.saveDisadvantage, ...modRollFlags.saveDisadvantage]);

  // Attunement count across standard inventory + customItems
  const attunedCount =
    character.inventory.filter((x) => x.attuned).length +
    (character.customItems ?? []).filter((x) => x.attuned).length;

  const extraDamageDice = collectModifierStrings(activeMods, 'extraDamageDice').map((x) => ({
    formula: x.value,
    sourceLabel: x.sourceLabel,
  }));
  const customModifierNotes = collectModifierStrings(activeMods, 'customNote').map((x) => ({
    note: x.value,
    sourceLabel: x.sourceLabel,
  }));
  const modifierBreakdowns = buildModifierBreakdowns(activeMods);
  const grantedSpells = collectGrantedSpells(character);

  // Collect all active manual override identifiers
  const activeOverrides: string[] = [];
  if (proficiencyBonusOverridden) activeOverrides.push('proficiencyBonus');
  if (maxHpOverridden) activeOverrides.push('maxHp');
  if (acOverridden) activeOverrides.push('ac');
  if (initiativeOverridden) activeOverrides.push('initiative');
  if (speeds.walkOverridden) activeOverrides.push('speedWalk');
  if (typeof character.manualOverrides.passivePerception === 'number') activeOverrides.push('passivePerception');
  if (spellcasting.spellSaveDcOverridden) activeOverrides.push('spellSaveDc');
  if (spellcasting.spellAttackOverridden) activeOverrides.push('spellAttackBonus');
  for (const ab of overriddenAbilities) activeOverrides.push(`ability:${ab}`);
  for (const [ab, st] of Object.entries(savingThrows)) {
    if (st.overridden) activeOverrides.push(`save:${ab}`);
  }
  for (const [sk, skObj] of Object.entries(skills)) {
    if (skObj.overridden) activeOverrides.push(`skill:${sk}`);
  }

  return {
    totalLevel,
    proficiencyBonus,
    proficiencyBonusOverridden,
    abilities,
    modifiers,
    overriddenAbilities,
    savingThrows,
    skills,
    passivePerception,
    passiveInvestigation,
    passiveInsight,
    maxHp,
    maxHpOverridden,
    isBloodied,
    hitDiceMax,
    armorClass,
    acFormulaUsed,
    acOverridden,
    initiative,
    initiativeOverridden,
    speeds,
    size,
    creatureTypes,
    senses,
    languages,
    resistances,
    immunities,
    vulnerabilities,
    attunedCount,
    attunedMax: 3,
    weaponAttacks,
    spellcasting,
    resourcePools,
    activeConditionReminders: [...conds.reminders, ...extraReminders],
    rollModifiers: {
      attackAdvantage: conds.attackAdvantage || modRollFlags.attackAdvantage,
      attackDisadvantage: conds.attackDisadvantage || modRollFlags.attackDisadvantage,
      abilityCheckAdvantage: modRollFlags.abilityCheckAdvantage,
      abilityCheckDisadvantage: conds.abilityCheckDisadvantage || modRollFlags.abilityCheckDisadvantage,
      saveAdvantage: Array.from(modRollFlags.saveAdvantage),
      saveDisadvantage: Array.from(mergedSaveDis),
      saveAutoFail: Array.from(conds.saveAutoFail),
    },
    extraDamageDice,
    customModifierNotes,
    modifierBreakdowns,
    grantedSpells,
    activeOverrides,
  };
}
