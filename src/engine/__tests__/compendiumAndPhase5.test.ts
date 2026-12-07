import { describe, expect, it } from 'vitest';
import {
  commitLevelUp,
  computeCharacterStats,
  getAllCompendiumEntries,
  lookupRuleEntry,
  previewLevelUp,
  searchCompendium,
  stepDownLevel,
} from '../index.js';
import { getAutoThemeForCharacter } from '../../themes/themeRegistry.js';
import { createProfileFromPreset } from '../../store/starterProfiles.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { useThemeStore } from '../../store/useThemeStore.js';

describe('Phase 5: Compendium Search, Tooltips Lookup, Level-Up Options, Roll Modifiers & Live Race Theme', () => {
  it('indexes all 8 datasets cleanly and filters by category and Extended CoA flag', () => {
    const all = getAllCompendiumEntries();
    const cats = new Set(all.map((e) => e.category));
    expect(cats.has('spell')).toBe(true);
    expect(cats.has('talent')).toBe(true);
    expect(cats.has('item')).toBe(true);
    expect(cats.has('condition')).toBe(true);
    expect(cats.has('class')).toBe(true);
    expect(cats.has('race')).toBe(true);
    expect(cats.has('companion')).toBe(true);
    expect(cats.has('background')).toBe(true);

    const spellHits = searchCompendium('fire', { category: 'spell', includeExtended: true, limit: 25 });
    expect(spellHits.length).toBeGreaterThan(0);
    expect(spellHits.every((x) => x.category === 'spell')).toBe(true);

    // Core vs Extended filtering (Dracthyr is extendedOnly)
    const noExt = searchCompendium('Dracthyr', { category: 'race', includeExtended: false });
    expect(noExt.some((e) => e.refId === 'dracthyr')).toBe(false);
    const withExt = searchCompendium('Dracthyr', { category: 'race', includeExtended: true });
    expect(withExt.some((e) => e.refId === 'dracthyr')).toBe(true);
  });

  it('resolves rich handbook rule entries across all sheet target kinds', () => {
    expect(lookupRuleEntry('spell', 'arcane_blast')?.name).toBe('Arcane Blast');
    expect(lookupRuleEntry('item', 'rifle')?.badges).toContain('Firearm');
    expect(lookupRuleEntry('condition', 'blood_plague')?.description).toBeTruthy();
    expect(lookupRuleEntry('background', 'soldier')?.name).toBe('Soldier (5e SRD)');
    expect(lookupRuleEntry('companion', 'frostwolf_companion')?.name).toBeTruthy();
    expect(lookupRuleEntry('class_feature', 'rage_points', { classId: 'warrior' })?.name).toBe('Rage Points');
    expect(lookupRuleEntry('race_trait', 'shadowmeld', { raceId: 'night_elf' })?.name).toBe('Shadowmeld');
  });

  it('applies level-up class options and reverts exact snapshot with stepDownLevel()', () => {
    const hunter = createProfileFromPreset('night_elf_hunter');
    hunter.classes[0].level = 2;
    hunter.hpRolls = [10, 6];

    const diff = previewLevelUp(hunter, {
      classId: 'hunter',
      hpMethod: 'average',
      specializationId: 'marksmanship',
    });
    expect(diff.newLevel).toBe(3);

    const leveled = commitLevelUp(hunter, {
      classId: 'hunter',
      hpMethod: 'average',
      specializationId: 'marksmanship',
      selectedOptions: { focus_techniques: ['aimed_shot'] },
    });
    expect(leveled.classes[0].level).toBe(3);
    expect(leveled.classes[0].selectedOptions?.focus_techniques).toContain('aimed_shot');

    const reverted = stepDownLevel(leveled);
    expect(reverted.classes[0].level).toBe(2);
    expect(reverted.classes[0].selectedOptions?.focus_techniques ?? []).not.toContain('aimed_shot');
  });

  it('computes condition-aware rollModifiers for Exhaustion, Paralyzed, and Invisible', () => {
    const base = createProfileFromPreset('tauren_warrior');
    const invisible = computeCharacterStats({ ...base, activeConditions: ['invisible'] });
    expect(invisible.rollModifiers.attackAdvantage).toBe(true);

    const paralyzed = computeCharacterStats({ ...base, activeConditions: ['paralyzed'] });
    expect(paralyzed.rollModifiers.saveAutoFail).toEqual(expect.arrayContaining(['str', 'dex']));

    const exhausted = computeCharacterStats({ ...base, exhaustionLevel: 3 });
    expect(exhausted.rollModifiers.abilityCheckDisadvantage).toBe(true);
    expect(exhausted.rollModifiers.attackDisadvantage).toBe(true);
    expect(exhausted.rollModifiers.saveDisadvantage).toHaveLength(6);
  });

  it('automatically updates themePreference and active themeId when race changes in auto mode', () => {
    expect(getAutoThemeForCharacter({ raceId: 'human', faction: 'alliance' })).toBe('race-human');
    expect(getAutoThemeForCharacter({ raceId: 'orc', faction: 'horde' })).toBe('race-orc');
    expect(getAutoThemeForCharacter({ raceId: 'blood_elf', faction: 'horde' })).toBe('race-blood_elf');
    expect(getAutoThemeForCharacter({ raceId: 'dracthyr', faction: 'neutral' })).toBe('race-dracthyr');

    const char = createProfileFromPreset('tauren_warrior'); // default mode: 'auto', race-tauren
    useProfileStore.setState({ activeCharacter: char, activeProfileId: char.id });
    useThemeStore.getState().syncFromCharacter(char);
    expect(useThemeStore.getState().themeId).toBe('race-tauren');

    useProfileStore.getState().updateActiveCharacter((prev) => ({
      ...prev,
      raceId: 'blood_elf',
      subraceId: 'silvermoon_blood_elf',
    }));
    expect(useProfileStore.getState().activeCharacter?.themePreference?.themeId).toBe('race-blood_elf');
    expect(useThemeStore.getState().themeId).toBe('race-blood_elf');
  });
});
