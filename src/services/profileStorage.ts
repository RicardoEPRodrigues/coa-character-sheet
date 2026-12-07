import type { CharacterState, ProfileSummary } from '../types/index.js';
import { parseAndValidateProfileJson, SAFE_ID_REGEX } from './importValidation.js';
import {
  isLocalStorageAvailable,
  safeGetLocalStorageItem,
  safeRemoveLocalStorageItem,
  safeSetLocalStorageItem,
} from './localStorageUtils.js';

const LS_INDEX_KEY = 'hoa.profiles.index.v1';
const LS_PROFILE_PREFIX = 'hoa.profile.v1.';

function assertSafeProfileId(id: string): void {
  if (!SAFE_ID_REGEX.test(id)) {
    throw new Error(`Invalid profile ID '${id}'.`);
  }
}

function deriveLocalSummary(char: CharacterState): ProfileSummary {
  const totalLevel = Math.max(1, char.classes.reduce((s, c) => s + c.level, 0));
  const primary = char.classes[0];
  return {
    id: char.id,
    name: char.name,
    faction: char.faction,
    raceId: char.raceId,
    ...(char.subraceId ? { subraceId: char.subraceId } : {}),
    ...(char.specialHeritageId ? { specialHeritageId: char.specialHeritageId } : {}),
    primaryClassId: primary?.classId ?? 'warrior',
    ...(primary?.specializationId ? { primarySpecId: primary.specializationId } : {}),
    totalLevel,
    themePreference: char.themePreference ?? { themeId: `race-${char.raceId}`, mode: 'auto' },
    updatedAt: char.updatedAt,
  };
}

function readLocalIndex(): ProfileSummary[] {
  try {
    const raw = safeGetLocalStorageItem(LS_INDEX_KEY);
    return raw ? (JSON.parse(raw) as ProfileSummary[]) : [];
  } catch {
    return [];
  }
}

function writeLocalIndex(list: ProfileSummary[]): void {
  safeSetLocalStorageItem(LS_INDEX_KEY, JSON.stringify(list));
}

export async function getStorageInfo(): Promise<{
  mode: 'browser-localStorage' | 'memory-fallback';
  profilesDir: string;
}> {
  if (!isLocalStorageAvailable()) {
    return { mode: 'memory-fallback', profilesDir: 'session://memory (use Save Backup .json)' };
  }
  return { mode: 'browser-localStorage', profilesDir: 'browser://localStorage' };
}

export async function listProfiles(): Promise<ProfileSummary[]> {
  return readLocalIndex().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

export async function loadProfile(id: string): Promise<CharacterState> {
  assertSafeProfileId(id);
  const raw = safeGetLocalStorageItem(LS_PROFILE_PREFIX + id);
  if (!raw) throw new Error(`Profile '${id}' not found in localStorage.`);
  return JSON.parse(raw) as CharacterState;
}

export async function saveProfile(character: CharacterState): Promise<ProfileSummary> {
  assertSafeProfileId(character.id);
  const updated: CharacterState = {
    ...character,
    themePreference: character.themePreference ?? { themeId: `race-${character.raceId}`, mode: 'auto' },
    updatedAt: new Date().toISOString(),
  };
  safeSetLocalStorageItem(LS_PROFILE_PREFIX + updated.id, JSON.stringify(updated));
  const summary = deriveLocalSummary(updated);
  const next = [summary, ...readLocalIndex().filter((p) => p.id !== updated.id)].sort((a, b) =>
    b.updatedAt.localeCompare(a.updatedAt)
  );
  writeLocalIndex(next);
  return summary;
}

export async function deleteProfile(id: string): Promise<ProfileSummary[]> {
  assertSafeProfileId(id);
  safeRemoveLocalStorageItem(LS_PROFILE_PREFIX + id);
  const next = readLocalIndex().filter((p) => p.id !== id);
  writeLocalIndex(next);
  return next;
}

export async function duplicateProfile(id: string): Promise<CharacterState> {
  const orig = await loadProfile(id);
  const copy: CharacterState = {
    ...JSON.parse(JSON.stringify(orig)),
    id: `char_${Math.random().toString(36).slice(2, 12)}`,
    name: `${orig.name} (Copy)`,
    updatedAt: new Date().toISOString(),
  };
  await saveProfile(copy);
  return copy;
}

export async function exportProfileJson(id: string): Promise<{ canceled: boolean; filePath?: string }> {
  const char = await loadProfile(id);
  const blob = new Blob([JSON.stringify(char, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${char.name.replace(/[^a-zA-Z0-9_-]+/g, '_')}.hoa.json`;
  a.click();
  URL.revokeObjectURL(url);
  return { canceled: false, filePath: a.download };
}

export async function importProfileJson(file?: File): Promise<{ canceled: boolean; character?: CharacterState }> {
  if (!file) return { canceled: true };
  const text = await file.text();
  const parsed = parseAndValidateProfileJson(text);
  const imported: CharacterState = {
    ...(parsed as CharacterState),
    id: `char_${Math.random().toString(36).slice(2, 12)}`,
    updatedAt: new Date().toISOString(),
  };
  await saveProfile(imported);
  return { canceled: false, character: imported };
}
