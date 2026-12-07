import { describe, expect, it } from 'vitest';
import { computeCharacterStats } from '../index.js';
import { makeBaseCharacter } from './testHelpers.js';

describe('Combat Math, Firearms, Armor Class & Manual Overrides', () => {
  it('omits ability modifier from Firearm damage rolls while keeping PB + DEX on attack roll', () => {
    const hunter = makeBaseCharacter({
      raceId: 'dwarf',
      subraceId: 'bronzebeard_dwarf',
      baseAbilities: { str: 10, dex: 16, con: 14, int: 10, wis: 14, cha: 8 },
      classes: [{ classId: 'hunter', level: 5, specializationId: 'marksmanship' }],
      hpRolls: Array(5).fill(6),
      inventory: [
        { instanceId: 'w1', itemId: 'rifle', quantity: 1, equipped: true },
        { instanceId: 'w2', itemId: 'longbow', quantity: 1, equipped: true },
        { instanceId: 'w3', itemId: 'throwing_glaive', quantity: 1, equipped: true },
      ],
    });
    const stats = computeCharacterStats(hunter);
    // DEX 16 -> +3, PB at Lv5 -> +3 => +6 to hit
    const rifle = stats.weaponAttacks.find((w) => w.itemId === 'rifle')!;
    const longbow = stats.weaponAttacks.find((w) => w.itemId === 'longbow')!;
    const glaive = stats.weaponAttacks.find((w) => w.itemId === 'throwing_glaive')!;

    expect(rifle.isFirearm).toBe(true);
    expect(rifle.addsAbilityModToDamage).toBe(false);
    expect(rifle.attackBonus).toBe(6);
    expect(rifle.damageExpression).toBe('2d8'); // NO +3 DEX!

    expect(longbow.addsAbilityModToDamage).toBe(true);
    expect(longbow.damageExpression).toBe('1d8 + 3');

    expect(glaive.attackBonus).toBe(6); // Finesse uses DEX +3
    expect(glaive.damageExpression).toBe('1d6 + 3');
  });

  it('picks optimal AC across armor, Monk Unarmored, Tauren feat, and Glaive Master dual warglaives', () => {
    const monk = computeCharacterStats(
      makeBaseCharacter({
        raceId: 'pandaren',
        subraceId: 'wandering_isle_pandaren',
        subraceAsiChoices: { dex: 1 },
        baseAbilities: { str: 10, dex: 16, con: 12, int: 10, wis: 15, cha: 8 },
        classes: [{ classId: 'monk', level: 3, specializationId: 'windwalker' }],
        hpRolls: [8, 5, 5],
      })
    );
    // DEX 17 (+3), WIS 17 (+3) -> 10 + 3 + 3 = 16 AC
    expect(monk.armorClass).toBe(16);

    const dh = computeCharacterStats(
      makeBaseCharacter({
        raceId: 'night_elf',
        specialHeritageId: 'felsworn',
        subraceAsiChoices: { con: 1 },
        baseAbilities: { str: 10, dex: 16, con: 16, int: 10, wis: 10, cha: 8 },
        classes: [{ classId: 'demon_hunter', level: 4, specializationId: 'havoc' }],
        featIds: ['glaive_master'],
        hpRolls: [8, 5, 5, 5],
        inventory: [{ instanceId: 'wg1', itemId: 'warglaive', quantity: 2, equipped: true }],
      })
    );
    // DEX 18 (+4), CON 17 (+3) -> 10 + 4 + 3 = 17 + 1 (Glaive Master dual warglaives) = 18
    expect(dh.armorClass).toBe(18);
  });

  it('honors Dwarf immunity to heavy armor speed penalty vs non-Dwarf penalty', () => {
    const humanLowStr = computeCharacterStats(
      makeBaseCharacter({
        baseAbilities: { str: 10, dex: 14, con: 13, int: 10, wis: 12, cha: 8 },
        inventory: [{ instanceId: 'a1', itemId: 'plate_armor', quantity: 1, equipped: true }],
      })
    );
    expect(humanLowStr.speeds.walk).toBe(20); // 30 - 10

    const dwarfLowStr = computeCharacterStats(
      makeBaseCharacter({
        raceId: 'dwarf',
        subraceId: 'bronzebeard_dwarf',
        subraceAsiChoices: { wis: 1 },
        baseAbilities: { str: 10, dex: 14, con: 13, int: 10, wis: 12, cha: 8 },
        inventory: [{ instanceId: 'a1', itemId: 'plate_armor', quantity: 1, equipped: true }],
      })
    );
    expect(dwarfLowStr.speeds.walk).toBe(25); // No heavy armor penalty
  });

  it('honors Manual Override pins and reports activeOverrides cleanly', () => {
    const overridden = computeCharacterStats(
      makeBaseCharacter({
        manualOverrides: {
          ac: 22,
          initiative: 9,
          maxHp: 99,
          skills: { perception: 15 },
        },
      })
    );
    expect(overridden.armorClass).toBe(22);
    expect(overridden.acOverridden).toBe(true);
    expect(overridden.initiative).toBe(9);
    expect(overridden.maxHp).toBe(99);
    expect(overridden.passivePerception).toBe(25);
    expect(overridden.activeOverrides).toEqual(
      expect.arrayContaining(['ac', 'initiative', 'maxHp', 'skill:perception'])
    );
  });
});
