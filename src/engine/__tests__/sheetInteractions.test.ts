import { describe, expect, it } from 'vitest';
import {
  applyLongRest,
  applyShortRest,
  computeCharacterStats,
} from '../index.js';
import { createProfileFromPreset } from '../../store/starterProfiles.js';

describe('Phase 4 Sheet Interactions, Override Pins & Live Trackers', () => {
  it('applies and resets manual override pins cleanly on computed stats', () => {
    const hero = createProfileFromPreset('night_elf_hunter');
    const baseDerived = computeCharacterStats(hero);

    expect(baseDerived.acOverridden).toBe(false);
    expect(baseDerived.activeOverrides).toHaveLength(0);

    const pinned = {
      ...hero,
      manualOverrides: {
        ac: 22,
        maxHp: 77,
        speedWalk: 45,
        initiative: 9,
        passivePerception: 21,
        savingThrows: { dex: 10 },
        skills: { perception: 12 },
      },
    };
    const overridden = computeCharacterStats(pinned);
    expect(overridden.armorClass).toBe(22);
    expect(overridden.acOverridden).toBe(true);
    expect(overridden.maxHp).toBe(77);
    expect(overridden.maxHpOverridden).toBe(true);
    expect(overridden.speeds.walk).toBe(45);
    expect(overridden.initiative).toBe(9);
    expect(overridden.passivePerception).toBe(21);
    expect(overridden.savingThrows.dex.bonus).toBe(10);
    expect(overridden.skills.perception.bonus).toBe(12);
    expect(overridden.activeOverrides.length).toBeGreaterThanOrEqual(7);

    // Resetting pins restores automatic math
    const restored = computeCharacterStats({ ...pinned, manualOverrides: {} });
    expect(restored.armorClass).toBe(baseDerived.armorClass);
    expect(restored.maxHp).toBe(baseDerived.maxHp);
    expect(restored.speeds.walk).toBe(baseDerived.speeds.walk);
  });

  it('recalculates derived stats live when toggling conditions, exhaustion, and active forms', () => {
    const base = createProfileFromPreset('tauren_warrior');
    const clean = computeCharacterStats(base);
    expect(clean.speeds.walk).toBe(30);

    const afflicted = computeCharacterStats({
      ...base,
      activeConditions: ['blood_plague', 'burning'],
      exhaustionLevel: 2,
      currentHp: 10, // Bloodied threshold check
    });

    expect(afflicted.isBloodied).toBe(true);
    expect(afflicted.speeds.walk).toBe(15); // halved by Exhaustion 2
    expect(afflicted.weaponAttacks[0].damageExpression).toContain('0.5');
    expect(afflicted.activeConditionReminders.length).toBeGreaterThan(0);

    // Night Elf Worgen active form grants Ultravision 120 ft. and climb speed equal to walk
    const worgen = createProfileFromPreset('tauren_warrior');
    worgen.raceId = 'worgen';
    worgen.subraceId = 'night_elf_worgen';
    worgen.activeFormId = 'worgen_form';
    const transformed = computeCharacterStats(worgen);
    expect(transformed.senses).toContain('Ultravision 120 ft.');
  });

  it('handles Short Rest, Long Rest, and Hunter Lone Wolf focus progression accurately', () => {
    const hunter = createProfileFromPreset('night_elf_hunter');
    hunter.classes[0].level = 6;
    const statsLv6 = computeCharacterStats(hunter);
    const focusPool = statsLv6.resourcePools.find((p) => p.id === 'focus_dice');
    expect(focusPool?.dieSize).toBe('d8');
    // Lv6 Hunter base 4 Focus Dice + 1 from Lone Wolf at Lv6 = 5
    expect(focusPool?.max).toBe(5);

    const spent = { ...hunter, currentHp: 20, resourceCurrent: { focus_dice: 1 } };
    const afterShort = applyShortRest(spent, statsLv6.resourcePools, { d10: 1 }, 8, statsLv6.maxHp);
    expect(afterShort.currentHp).toBe(28);
    expect(afterShort.hitDiceUsed.d10).toBe(1);
    expect(afterShort.resourceCurrent.focus_dice).toBe(5);

    const afterLong = applyLongRest(afterShort, statsLv6.resourcePools, statsLv6.maxHp, statsLv6.hitDiceMax);
    expect(afterLong.currentHp).toBe(statsLv6.maxHp);
    expect(afterLong.deathSaves).toEqual({ successes: 0, failures: 0 });
  });
});
