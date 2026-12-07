import { describe, expect, it } from 'vitest';
import {
  computeCharacterStats,
  getAbilityModifier,
  getPointBuyCost,
  getProficiencyBonus,
  validateStandardArray,
} from '../index.js';
import { makeBaseCharacter } from './testHelpers.js';

describe('Ability Math, Point Buy & Racial Traits', () => {
  it('computes 5e ability modifiers and proficiency bonuses accurately', () => {
    expect(getAbilityModifier(8)).toBe(-1);
    expect(getAbilityModifier(10)).toBe(0);
    expect(getAbilityModifier(15)).toBe(2);
    expect(getAbilityModifier(20)).toBe(5);
    expect(getProficiencyBonus(1)).toBe(2);
    expect(getProficiencyBonus(5)).toBe(3);
    expect(getProficiencyBonus(9)).toBe(4);
    expect(getProficiencyBonus(13)).toBe(5);
    expect(getProficiencyBonus(17)).toBe(6);
  });

  it('validates Standard Array and 27-Point Buy', () => {
    expect(validateStandardArray({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 })).toBe(true);
    expect(validateStandardArray({ str: 15, dex: 15, con: 13, int: 12, wis: 10, cha: 8 })).toBe(false);

    const pbValid = getPointBuyCost({ str: 15, dex: 15, con: 15, int: 8, wis: 8, cha: 8 });
    expect(pbValid.valid).toBe(true);
    expect(pbValid.spent).toBe(27);

    const pbTooHigh = getPointBuyCost({ str: 16, dex: 14, con: 13, int: 10, wis: 10, cha: 8 });
    expect(pbTooHigh.valid).toBe(false);
  });

  it('applies Mulgore Tauren +2 CON, +1 STR/WIS choice, and +1 HP per level (Endurance)', () => {
    const tauren = makeBaseCharacter({
      faction: 'horde',
      raceId: 'tauren',
      subraceId: 'mulgore_tauren',
      subraceAsiChoices: { str: 1 },
      classes: [{ classId: 'warrior', level: 3 }],
      hpRolls: [10, 6, 6],
    });
    const stats = computeCharacterStats(tauren);
    expect(stats.abilities.con).toBe(15); // 13 + 2
    expect(stats.abilities.str).toBe(16); // 15 + 1
    expect(stats.modifiers.con).toBe(2);
    // HP = (10 + 6 + 6) + (CON +2 + Endurance +1) * 3 = 22 + 9 = 31
    expect(stats.maxHp).toBe(31);
    expect(stats.languages).toContain('orcish');
    expect(stats.languages).toContain('taur_ahe');
  });

  it('applies Darnassus Night Elf 35 ft. walk speed and Ultravision', () => {
    const nelf = makeBaseCharacter({
      raceId: 'night_elf',
      subraceId: 'darnassus_night_elf',
      subraceAsiChoices: { wis: 1 },
    });
    const stats = computeCharacterStats(nelf);
    expect(stats.abilities.dex).toBe(16); // 14 + 2
    expect(stats.abilities.wis).toBe(13); // 12 + 1
    expect(stats.speeds.walk).toBe(35);
    expect(stats.senses).toContain('Ultravision 60 ft.');
    expect(stats.resistances).toContain('poison');
  });

  it('applies Gnomeregan Gnome Expansive Mind (half PB on unproficient INT skills)', () => {
    const gnome = makeBaseCharacter({
      raceId: 'gnome',
      subraceId: 'gnomeregan_gnome',
      subraceAsiChoices: { dex: 1 },
      baseAbilities: { str: 8, dex: 14, con: 13, int: 14, wis: 12, cha: 10 },
      skillProficiencies: { arcana: 1 }, // proficient in Arcana, NOT History/Investigation/Nature/Religion
      classes: [{ classId: 'mage', level: 5 }], // PB = +3 -> floor(3/2) = +1
      hpRolls: [6, 4, 4, 4, 4],
    });
    const stats = computeCharacterStats(gnome);
    expect(stats.abilities.int).toBe(16); // 14 + 2, mod +3
    expect(stats.skills.arcana.bonus).toBe(6); // +3 INT + 3 PB
    expect(stats.skills.history.proficiency).toBe(0.5);
    expect(stats.skills.history.bonus).toBe(4); // +3 INT + floor(3/2)=1
  });

  it('applies Universal Special Heritages (Felsworn / Undead) & v1.9 Tasha Custom Origin', () => {
    const felswornElf = makeBaseCharacter({
      faction: 'horde',
      raceId: 'blood_elf',
      subraceId: 'silvermoon_blood_elf',
      specialHeritageId: 'felsworn',
      subraceAsiChoices: { con: 1 },
      classes: [{ classId: 'demon_hunter', level: 2 }],
      hpRolls: [8, 5],
    });
    const fStats = computeCharacterStats(felswornElf);
    expect(fStats.creatureTypes).toEqual(['Humanoid', 'Fiend']);
    expect(fStats.languages).toContain('eredun');
    expect(fStats.abilities.con).toBe(14); // 13 + 1

    const dracthyr = makeBaseCharacter({
      faction: 'neutral',
      raceId: 'dracthyr',
      subraceId: 'healing_wings_dracthyr',
      useTashaCustomOrigin: true,
      tashaAsi: { cha: 2, con: 1 },
      classes: [{ classId: 'evoker', level: 1 }],
      hpRolls: [6],
    });
    const dStats = computeCharacterStats(dracthyr);
    expect(dStats.abilities.cha).toBe(10); // 8 + 2
    expect(dStats.abilities.con).toBe(14); // 13 + 1
  });
});
