import { describe, expect, it } from 'vitest';
import {
  applyEndCombat,
  applyLongRest,
  applyShortRest,
  computeCharacterStats,
} from '../index.js';
import { makeBaseCharacter } from './testHelpers.js';

describe('Conditions, Unholy Diseases & Rest / End Combat Recovery', () => {
  it('applies Blood Plague, Frost Fever, Exhaustion 4, and Bloodied state correctly', () => {
    const ch = makeBaseCharacter({
      classes: [{ classId: 'warrior', level: 4, specializationId: 'arms' }],
      hpRolls: [10, 6, 6, 6],
      currentHp: 10, // <= half of 32 (even before exh 4)
      exhaustionLevel: 4, // Halves max HP & speed
      activeConditions: ['blood_plague', 'frost_fever'],
      inventory: [{ instanceId: 'w1', itemId: 'longsword', quantity: 1, equipped: true }],
    });
    const stats = computeCharacterStats(ch);
    // Base maxHp = (10+6+6+6) + (1*4) = 32 -> halved by Exhaustion 4 = 16
    expect(stats.maxHp).toBe(16);
    // Speed 30 * 0.5 (Exh 2+) * 0.5 (Frost Fever) = 7.5 -> 7
    expect(stats.speeds.walk).toBe(7);
    // Longsword notes Blood Plague x0.5 damage
    expect(stats.weaponAttacks[0].damageExpression).toContain('×0.5 Blood Plague');
    expect(stats.activeConditionReminders.some((r) => r.includes('Blood Plague'))).toBe(true);
    expect(stats.activeConditionReminders.some((r) => r.includes('Frost Fever'))).toBe(true);
  });

  it('activates Worgen Form climb speed & darkvision', () => {
    const worgen = computeCharacterStats(
      makeBaseCharacter({
        raceId: 'worgen',
        subraceId: 'human_worgen',
        subraceAsiChoices: { str: 2, dex: 1 },
        activeFormId: 'worgen_form',
      })
    );
    expect(worgen.speeds.climb).toBe(20);
    expect(worgen.senses).toContain('Darkvision 60 ft.');
  });

  it('recovers 1 DK Rune on Short Rest and all Runes + HP on Long Rest; clears Rage out of combat', () => {
    const dkState = makeBaseCharacter({
      raceId: 'undead',
      subraceId: 'undead_human',
      classes: [{ classId: 'death_knight', level: 5, specializationId: 'blood' }],
      hpRolls: [10, 6, 6, 6, 6],
      currentHp: 20,
      hitDiceUsed: { d4: 0, d6: 0, d8: 0, d10: 3, d12: 0 },
      resourceCurrent: { runes: 0, malefic_rites: 0 },
    });
    const dkStats = computeCharacterStats(dkState);
    expect(dkStats.maxHp).toBe(44); // 34 + (CON +2 * 5)

    const afterSr = applyShortRest(dkState, dkStats.resourcePools, { d10: 1 }, 9, dkStats.maxHp);
    expect(afterSr.resourceCurrent.runes).toBe(1); // Only 1 Rune on Short Rest!
    expect(afterSr.resourceCurrent.malefic_rites).toBe(1); // Full on SR/LR
    expect(afterSr.currentHp).toBe(29);
    expect(afterSr.hitDiceUsed.d10).toBe(4);

    const afterLr = applyLongRest(afterSr, dkStats.resourcePools, dkStats.maxHp, dkStats.hitDiceMax);
    expect(afterLr.resourceCurrent.runes).toBe(3);
    expect(afterLr.currentHp).toBe(44);
    expect(afterLr.hitDiceUsed.d10).toBe(2); // 4 - floor(5/2)=2

    // Warrior Rage clears on End Combat
    const war = makeBaseCharacter({
      classes: [{ classId: 'warrior', level: 5, specializationId: 'fury' }],
      resourceCurrent: { rage_points: 4 },
    });
    const warStats = computeCharacterStats(war);
    const afterCombat = applyEndCombat(war, warStats.resourcePools);
    expect(afterCombat.resourceCurrent.rage_points).toBe(0);
  });
});
