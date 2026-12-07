import type { CharacterState } from '../types/index.js';
import { emptyHomebrewLibrary, loadHomebrewLibrary, saveHomebrewLibrary } from './homebrewStorage.js';
import {
  parseAndValidateFullBackupJson,
  SAFE_ID_REGEX,
  type FullBackupPayload,
} from './importValidation.js';
import { listProfiles, loadProfile, saveProfile } from './profileStorage.js';

export async function buildFullBackupPayload(): Promise<FullBackupPayload> {
  const summaries = await listProfiles();
  const profiles: CharacterState[] = [];
  for (const s of summaries) {
    try {
      profiles.push(await loadProfile(s.id));
    } catch {
      // Skip unreadable entry while preserving remaining heroes
    }
  }
  const homebrew = await loadHomebrewLibrary().catch(() => emptyHomebrewLibrary());

  return {
    format: 'hoa-full-backup',
    version: 1,
    exportedAt: new Date().toISOString(),
    profiles,
    homebrew,
  };
}

export async function exportFullBackupJson(): Promise<{
  profilesCount: number;
  homebrewCount: number;
  fileName: string;
}> {
  const payload = await buildFullBackupPayload();
  const dateStamp = new Date().toISOString().slice(0, 10);
  const fileName = `heroes-of-azeroth-backup-${dateStamp}.json`;

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.click();
  } finally {
    URL.revokeObjectURL(url);
  }

  const homebrewCount =
    payload.homebrew.items.length +
    payload.homebrew.spells.length +
    payload.homebrew.features.length +
    payload.homebrew.conditions.length;

  return {
    profilesCount: payload.profiles.length,
    homebrewCount,
    fileName,
  };
}

export async function restoreFullBackupJson(source: File | string): Promise<{
  profilesRestored: number;
  homebrewEntriesMerged: number;
  firstProfileId?: string;
}> {
  const raw = typeof source === 'string' ? source : await source.text();
  const parsed = parseAndValidateFullBackupJson(raw);

  const existingIds = new Set((await listProfiles()).map((p) => p.id));
  let firstProfileId: string | undefined;
  let profilesRestored = 0;

  for (const rawChar of parsed.profiles) {
    let id = typeof rawChar.id === 'string' && SAFE_ID_REGEX.test(rawChar.id) ? rawChar.id : '';
    if (!id) {
      id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? `char_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
          : `char_${Math.random().toString(36).slice(2, 14)}`;
    }
    const normalized: CharacterState = {
      ...rawChar,
      id,
      updatedAt: new Date().toISOString(),
    };
    await saveProfile(normalized);
    existingIds.add(id);
    if (!firstProfileId) firstProfileId = id;
    profilesRestored++;
  }

  const curHb = await loadHomebrewLibrary();
  const mergeById = <T extends { id: string }>(existing: T[], incoming: T[]) => {
    const map = new Map(existing.map((x) => [x.id, x]));
    for (const entry of incoming) {
      if (entry && typeof entry.id === 'string') map.set(entry.id, entry);
    }
    return Array.from(map.values());
  };

  await saveHomebrewLibrary({
    items: mergeById(curHb.items, parsed.homebrew.items),
    spells: mergeById(curHb.spells, parsed.homebrew.spells),
    features: mergeById(curHb.features, parsed.homebrew.features),
    conditions: mergeById(curHb.conditions, parsed.homebrew.conditions),
    updatedAt: new Date().toISOString(),
  });

  const homebrewEntriesMerged =
    parsed.homebrew.items.length +
    parsed.homebrew.spells.length +
    parsed.homebrew.features.length +
    parsed.homebrew.conditions.length;

  return {
    profilesRestored,
    homebrewEntriesMerged,
    firstProfileId,
  };
}
