import { afterEach, describe, expect, it, vi } from 'vitest';
import { MAX_BACKUP_BYTES, parseAndValidateFullBackupJson } from '../../services/importValidation.js';
import { QUOTA_EXCEEDED_MESSAGE, safeSetLocalStorageItem } from '../../services/localStorageUtils.js';
import { createProfileFromPreset } from '../../store/starterProfiles.js';

describe('Web Backup Validation & Browser Quota Safety', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('validates a full backup bundle containing multiple heroes and custom homebrew', () => {
    const hero1 = createProfileFromPreset('tauren_warrior', 'Cairne Web');
    const hero2 = createProfileFromPreset('blood_elf_mage', 'Rommath Web');

    const payload = {
      format: 'hoa-full-backup',
      version: 1,
      exportedAt: '2026-12-07T00:00:00.000Z',
      profiles: [hero1, hero2],
      homebrew: {
        items: [
          {
            id: 'hb-web-1',
            name: 'Tome of Dalaran',
            category: 'wondrous',
            rarity: 'rare',
            quantity: 1,
            weightLb: 2,
            equipped: false,
            requiresAttunement: false,
            attuned: false,
            modifiers: [],
            description: 'Custom arcana focus.',
          },
        ],
        spells: [],
        features: [],
        conditions: [],
        updatedAt: '2026-12-07T00:00:00.000Z',
      },
    };

    const parsed = parseAndValidateFullBackupJson(JSON.stringify(payload));
    expect(parsed.profiles).toHaveLength(2);
    expect(parsed.profiles[0].name).toBe('Cairne Web');
    expect(parsed.profiles[1].name).toBe('Rommath Web');
    expect(parsed.homebrew.items).toHaveLength(1);
    expect(parsed.homebrew.items[0].name).toBe('Tome of Dalaran');
  });

  it('allows omitted homebrew in backup JSON and rejects malformed, oversized, or invalid backups', () => {
    const hero = createProfileFromPreset('human_paladin', 'Fordring Web');
    const withoutHb = parseAndValidateFullBackupJson(JSON.stringify({ profiles: [hero] }));
    expect(withoutHb.profiles).toHaveLength(1);
    expect(withoutHb.homebrew.items).toEqual([]);

    expect(() => parseAndValidateFullBackupJson('{not valid json')).toThrow(/Invalid JSON format/);
    expect(() => parseAndValidateFullBackupJson('x'.repeat(MAX_BACKUP_BYTES + 128))).toThrow(/maximum allowed size/);
    expect(() => parseAndValidateFullBackupJson(JSON.stringify({ format: 'wrong', profiles: [] }))).toThrow(
      /Unrecognized backup format/
    );
    expect(() =>
      parseAndValidateFullBackupJson(JSON.stringify({ profiles: [{ name: 'BrokenHero' }] }))
    ).toThrow(/raceId/);

    // Strips __proto__ pollution keys safely
    const malicious = `{"__proto__":{"polluted":true},"format":"hoa-full-backup","profiles":[${JSON.stringify(hero)}]}`;
    const cleaned = parseAndValidateFullBackupJson(malicious);
    expect(cleaned.profiles).toHaveLength(1);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('translates browser QuotaExceededError into a clear recovery message', () => {
    const quotaErr = new Error('QuotaExceededError');
    quotaErr.name = 'QuotaExceededError';
    vi.stubGlobal('localStorage', {
      setItem: () => {
        throw quotaErr;
      },
    });

    expect(() => safeSetLocalStorageItem('test_key', 'payload')).toThrow(QUOTA_EXCEEDED_MESSAGE);
  });
});
