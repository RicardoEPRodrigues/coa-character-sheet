import { describe, expect, it } from 'vitest';
import {
  commitLevelUp,
  computeCharacterStats,
  previewLevelUp,
  stepDownLevel,
} from '../index.js';
import { makeBaseCharacter } from './testHelpers.js';

describe('Guided Level-Up Progression (Level 1 -> Level 5) & Step-Down Undo', () => {
  it('progresses a Mulgore Tauren Warrior from Lv1 to Lv5 cleanly with diff & undo', () => {
    let char = makeBaseCharacter({
      faction: 'horde',
      raceId: 'tauren',
      subraceId: 'mulgore_tauren',
      subraceAsiChoices: { str: 1 },
      baseAbilities: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
      classes: [{ classId: 'warrior', level: 1 }],
      hpRolls: [10],
      currentHp: 14, // 10 + CON(+3) + Endurance(+1) = 14
    });

    expect(computeCharacterStats(char).maxHp).toBe(14);

    // Level 2: Rage Points & Action Surge unlock
    const diff2 = previewLevelUp(char, { classId: 'warrior', hpMethod: 'average' });
    expect(diff2.newLevel).toBe(2);
    expect(diff2.unlockedFeatures).toEqual(expect.arrayContaining(['Action Surge', 'Rage Points']));
    expect(diff2.resourceChanges.some((r) => r.name === 'Rage Points' && r.after === '2')).toBe(true);
    char = commitLevelUp(char, { classId: 'warrior', hpMethod: 'average' });

    // Level 3: Specialization (Arms)
    const diff3 = previewLevelUp(char, { classId: 'warrior', hpMethod: 'average', specializationId: 'arms' });
    expect(diff3.requiresSpecializationChoice).toBe(true);
    char = commitLevelUp(char, { classId: 'warrior', hpMethod: 'average', specializationId: 'arms' });

    // Level 4: ASI +2 STR (16 -> 18)
    char = commitLevelUp(char, { classId: 'warrior', hpMethod: 'average', asi: { str: 2 } });
    expect(computeCharacterStats(char).abilities.str).toBe(18);

    // Level 5: PB +2 -> +3, Extra Attack, Rage Max -> 4
    const diff5 = previewLevelUp(char, { classId: 'warrior', hpMethod: 'average' });
    expect(diff5.previousProficiencyBonus).toBe(2);
    expect(diff5.newProficiencyBonus).toBe(3);
    expect(diff5.unlockedFeatures).toContain('Extra Attack');
    char = commitLevelUp(char, { classId: 'warrior', hpMethod: 'average' });

    const finalStats = computeCharacterStats(char);
    expect(finalStats.totalLevel).toBe(5);
    // Max HP = 10 + 4*6 + (CON +3 + Endurance +1) * 5 = 34 + 20 = 54
    expect(finalStats.maxHp).toBe(54);

    // Step down back to Level 4
    const stepped = stepDownLevel(char);
    expect(computeCharacterStats(stepped).totalLevel).toBe(4);
    expect(computeCharacterStats(stepped).proficiencyBonus).toBe(2);
  });

  it('progresses a Darnassus Night Elf Hunter from Lv1 to Lv5 verifying Focus Die upgrade d6 -> d8', () => {
    let char = makeBaseCharacter({
      faction: 'alliance',
      raceId: 'night_elf',
      subraceId: 'darnassus_night_elf',
      subraceAsiChoices: { wis: 1 },
      baseAbilities: { str: 10, dex: 15, con: 14, int: 10, wis: 13, cha: 8 },
      classes: [{ classId: 'hunter', level: 1 }],
      hpRolls: [10],
      currentHp: 12,
    });

    char = commitLevelUp(char, { classId: 'hunter', hpMethod: 'average' }); // Lv2 -> 2d6
    expect(computeCharacterStats(char).resourcePools.find((p) => p.id === 'focus_dice')).toMatchObject({
      max: 2,
      dieSize: 'd6',
    });

    char = commitLevelUp(char, { classId: 'hunter', hpMethod: 'average', specializationId: 'marksmanship' }); // Lv3 -> 3d6
    char = commitLevelUp(char, { classId: 'hunter', hpMethod: 'average', asi: { dex: 1, wis: 1 } }); // Lv4 -> DEX 18, WIS 15

    const diff5 = previewLevelUp(char, { classId: 'hunter', hpMethod: 'average' });
    expect(diff5.resourceChanges).toContainEqual({ name: 'Focus Dice', before: '3d6', after: '4d8' });

    char = commitLevelUp(char, { classId: 'hunter', hpMethod: 'average' });
    const lv5Stats = computeCharacterStats(char);
    expect(lv5Stats.totalLevel).toBe(5);
    expect(lv5Stats.abilities.dex).toBe(18);
    expect(lv5Stats.abilities.wis).toBe(15);
    expect(lv5Stats.resourcePools.find((p) => p.id === 'focus_dice')).toMatchObject({
      max: 4,
      dieSize: 'd8',
    });
  });
});
