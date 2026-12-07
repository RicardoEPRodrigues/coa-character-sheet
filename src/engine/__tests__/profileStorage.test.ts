import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteProfile,
  duplicateProfile,
  importProfileJson,
  listProfiles,
  loadProfile,
  saveProfile,
} from '../../services/profileStorage.js';
import {
  loadHomebrewLibrary,
  saveHomebrewLibrary,
} from '../../services/homebrewStorage.js';
import {
  parseAndValidateHomebrewJson,
  parseAndValidateProfileJson,
} from '../../services/importValidation.js';
import { clearMemoryFallbackStorage } from '../../services/localStorageUtils.js';
import { createProfileFromPreset } from '../../store/starterProfiles.js';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear: () => map.clear(),
    getItem: (k: string) => map.get(k) ?? null,
    key: (idx: number) => Array.from(map.keys())[idx] ?? null,
    removeItem: (k: string) => {
      map.delete(k);
    },
    setItem: (k: string, v: string) => {
      map.set(k, String(v));
    },
  };
}

describe('Per-Profile Browser Storage & Validation (profileStorage.ts)', () => {
  beforeEach(() => {
    clearMemoryFallbackStorage();
    vi.stubGlobal('localStorage', createMemoryStorage());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearMemoryFallbackStorage();
  });

  it('saves, lists, loads, duplicates, re-imports, and deletes profiles independently', async () => {
    const tauren = createProfileFromPreset('tauren_warrior', 'Korg Thunderhoof');
    tauren.themePreference = { themeId: 'horde', mode: 'manual' };

    const summary = await saveProfile(tauren);
    expect(summary.id).toBe(tauren.id);
    expect(summary.themePreference).toEqual({ themeId: 'horde', mode: 'manual' });

    const list = await listProfiles();
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Korg Thunderhoof');

    const loaded = await loadProfile(tauren.id);
    expect(loaded.themePreference).toEqual({ themeId: 'horde', mode: 'manual' });

    const copy = await duplicateProfile(tauren.id);
    expect(copy.id).not.toBe(tauren.id);
    expect(copy.name).toBe('Korg Thunderhoof (Copy)');
    expect(await listProfiles()).toHaveLength(2);

    const mockFile = { text: async () => JSON.stringify(loaded) } as File;
    const importedRes = await importProfileJson(mockFile);
    expect(importedRes.canceled).toBe(false);
    expect(importedRes.character?.id).not.toBe(tauren.id);
    expect(await listProfiles()).toHaveLength(3);

    const afterDelete = await deleteProfile(copy.id);
    expect(afterDelete).toHaveLength(2);
    await expect(loadProfile(copy.id)).rejects.toThrow();
  });

  it('rejects unsafe profile IDs to prevent path traversal', async () => {
    await expect(loadProfile('../secrets')).rejects.toThrow(/Invalid profile ID/);
  });

  it('persists profile updates and homebrew library snapshots cleanly in localStorage', async () => {
    const hero = createProfileFromPreset('tauren_warrior', 'Cairne');

    for (let i = 0; i < 8; i++) {
      await saveProfile({ ...hero, xp: i * 100 });
    }
    const reloadedHero = await loadProfile(hero.id);
    expect(reloadedHero.xp).toBe(700);
    expect(await listProfiles()).toHaveLength(1);

    const emptyLib = await loadHomebrewLibrary();
    for (let i = 0; i < 8; i++) {
      await saveHomebrewLibrary({
        ...emptyLib,
        items: [
          {
            id: 'test-item',
            name: `Blade +${i}`,
            category: 'weapon',
            rarity: 'uncommon',
            quantity: 1,
            weightLb: 3,
            equipped: false,
            requiresAttunement: false,
            attuned: false,
            modifiers: [],
            description: 'Test blade.',
          },
        ],
      });
    }
    const reloadedLib = await loadHomebrewLibrary();
    expect(reloadedLib.items).toHaveLength(1);
    expect(reloadedLib.items[0].name).toBe('Blade +7');
  });

  it('rejects malformed, oversized, and schema-invalid JSON imports while stripping prototype pollution keys', () => {
    // Malformed JSON
    expect(() => parseAndValidateProfileJson('{bad json')).toThrow(/Invalid JSON format/);
    expect(() => parseAndValidateHomebrewJson('{bad json')).toThrow(/Invalid JSON format/);

    // Oversized JSON (> 2 MB)
    const oversized = 'x'.repeat(2 * 1024 * 1024 + 64);
    expect(() => parseAndValidateProfileJson(oversized)).toThrow(/maximum allowed size/);
    expect(() => parseAndValidateHomebrewJson(oversized)).toThrow(/maximum allowed size/);

    // Missing required fields
    expect(() => parseAndValidateProfileJson(JSON.stringify({ name: 'Incomplete' }))).toThrow(/raceId/);
    expect(() => parseAndValidateProfileJson(JSON.stringify({ name: 'NoClasses', raceId: 'human', classes: [] }))).toThrow(/classes/);
    expect(() => parseAndValidateHomebrewJson(JSON.stringify({ foo: 'bar' }))).toThrow(/at least one array/);
    expect(() => parseAndValidateHomebrewJson(JSON.stringify({ items: [{ name: 'Missing ID' }] }))).toThrow(/non-empty string "id"/);

    // Prototype pollution keys stripped safely
    const valid = createProfileFromPreset('human_paladin', 'Turalyon');
    const maliciousJson = `{"__proto__":{"polluted":true},"name":${JSON.stringify(valid.name)},"raceId":"human","classes":[{"classId":"paladin","level":1}]}`;
    const imported = parseAndValidateProfileJson(maliciousJson);
    expect(imported.name).toBe('Turalyon');
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});
