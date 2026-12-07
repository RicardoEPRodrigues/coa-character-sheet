import type { AbilityKey } from '../types/common.js';
import type { CharacterState, HomebrewLibrary } from '../types/character.js';

export const MAX_IMPORT_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_BACKUP_BYTES = 10 * 1024 * 1024; // 10 MB
export const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]{1,80}$/;

const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ABILITY_KEYS: AbilityKey[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export interface FullBackupPayload {
  format: 'hoa-full-backup';
  version: 1;
  exportedAt: string;
  profiles: CharacterState[];
  homebrew: HomebrewLibrary;
}

function isPlainObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

/**
 * Recursively strips `__proto__`, `constructor`, and `prototype` keys from parsed JSON objects
 * to guard against prototype pollution before normalization or merging.
 */
export function stripDangerousKeys(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripDangerousKeys);
  }
  if (isPlainObject(value)) {
    const clean: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (DANGEROUS_KEYS.has(k)) continue;
      clean[k] = stripDangerousKeys(v);
    }
    return clean;
  }
  return value;
}

function safeParseLimitedJson(rawJson: string, label: string, maxBytes = MAX_IMPORT_BYTES): unknown {
  if (typeof rawJson !== 'string' || rawJson.trim().length === 0) {
    throw new Error(`${label} is empty.`);
  }
  if (rawJson.length > maxBytes) {
    const limitMb = Math.round(maxBytes / (1024 * 1024));
    throw new Error(`${label} exceeds the maximum allowed size of ${limitMb} MB.`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'syntax error';
    throw new Error(`Invalid JSON format in ${label}: ${detail}`);
  }
  return stripDangerousKeys(parsed);
}

function validateProfileObject(cleaned: unknown, contextLabel = 'Imported character file'): Partial<CharacterState> {
  if (!isPlainObject(cleaned)) {
    throw new Error(`${contextLabel} must be a JSON object.`);
  }

  if (typeof cleaned.name !== 'string' || cleaned.name.trim().length === 0 || cleaned.name.trim().length > 120) {
    throw new Error('Imported character JSON must include a valid "name" (1-120 characters).');
  }
  if (typeof cleaned.raceId !== 'string' || cleaned.raceId.trim().length === 0) {
    throw new Error('Imported character JSON must include a valid "raceId".');
  }
  if (!Array.isArray(cleaned.classes) || cleaned.classes.length === 0) {
    throw new Error('Imported character JSON must include a non-empty "classes" array.');
  }
  for (const cls of cleaned.classes) {
    if (
      !isPlainObject(cls) ||
      typeof cls.classId !== 'string' ||
      cls.classId.trim().length === 0 ||
      typeof cls.level !== 'number' ||
      !Number.isFinite(cls.level) ||
      cls.level < 1 ||
      cls.level > 20
    ) {
      throw new Error('Each entry in "classes" must include a valid "classId" and numeric "level" (1-20).');
    }
  }

  if (cleaned.baseAbilities !== undefined) {
    if (!isPlainObject(cleaned.baseAbilities)) {
      throw new Error('"baseAbilities" must be an object when provided.');
    }
    for (const key of ABILITY_KEYS) {
      const score = cleaned.baseAbilities[key];
      if (score !== undefined && (typeof score !== 'number' || !Number.isFinite(score) || score < 1 || score > 30)) {
        throw new Error(`Invalid ability score "${key}": expected a number between 1 and 30.`);
      }
    }
  }

  const normalized = cleaned as Partial<CharacterState>;
  const currencyObj = isPlainObject(cleaned.currency) ? cleaned.currency : {};
  const deathSavesObj = isPlainObject(cleaned.deathSaves) ? cleaned.deathSaves : {};

  return {
    ...normalized,
    name: cleaned.name.trim(),
    inventory: Array.isArray(normalized.inventory) ? normalized.inventory : [],
    currency: {
      cp: typeof currencyObj.cp === 'number' && Number.isFinite(currencyObj.cp) ? currencyObj.cp : 0,
      sp: typeof currencyObj.sp === 'number' && Number.isFinite(currencyObj.sp) ? currencyObj.sp : 0,
      ep: typeof currencyObj.ep === 'number' && Number.isFinite(currencyObj.ep) ? currencyObj.ep : 0,
      gp: typeof currencyObj.gp === 'number' && Number.isFinite(currencyObj.gp) ? currencyObj.gp : 0,
      pp: typeof currencyObj.pp === 'number' && Number.isFinite(currencyObj.pp) ? currencyObj.pp : 0,
    },
    activeConditions: Array.isArray(normalized.activeConditions) ? normalized.activeConditions : [],
    manualOverrides: isPlainObject(normalized.manualOverrides) ? normalized.manualOverrides : {},
    hpRolls: Array.isArray(normalized.hpRolls) ? normalized.hpRolls : [],
    skillProficiencies: isPlainObject(normalized.skillProficiencies) ? normalized.skillProficiencies : {},
    savingThrowProficiencies: Array.isArray(normalized.savingThrowProficiencies)
      ? normalized.savingThrowProficiencies
      : [],
    extraLanguages: Array.isArray(normalized.extraLanguages) ? normalized.extraLanguages : [],
    extraToolProficiencies: Array.isArray(normalized.extraToolProficiencies) ? normalized.extraToolProficiencies : [],
    featIds: Array.isArray(normalized.featIds) ? normalized.featIds : [],
    asiLevels: isPlainObject(normalized.asiLevels) ? normalized.asiLevels : {},
    featAsiChoices: isPlainObject(normalized.featAsiChoices) ? normalized.featAsiChoices : {},
    knownSpellIds: Array.isArray(normalized.knownSpellIds) ? normalized.knownSpellIds : [],
    preparedSpellIds: Array.isArray(normalized.preparedSpellIds) ? normalized.preparedSpellIds : [],
    resourceCurrent: isPlainObject(normalized.resourceCurrent) ? normalized.resourceCurrent : {},
    spellSlotsUsed: isPlainObject(normalized.spellSlotsUsed) ? normalized.spellSlotsUsed : {},
    hitDiceUsed: isPlainObject(normalized.hitDiceUsed)
      ? normalized.hitDiceUsed
      : { d4: 0, d6: 0, d8: 0, d10: 0, d12: 0 },
    deathSaves: {
      successes: typeof deathSavesObj.successes === 'number' ? deathSavesObj.successes : 0,
      failures: typeof deathSavesObj.failures === 'number' ? deathSavesObj.failures : 0,
    },
    levelHistory: Array.isArray(normalized.levelHistory) ? normalized.levelHistory : [],
  };
}

function validateHomebrewObject(cleaned: unknown, requireAtLeastOneBucket: boolean): Partial<HomebrewLibrary> {
  if (!isPlainObject(cleaned)) {
    throw new Error('Imported homebrew pack must be a JSON object.');
  }

  const buckets = ['items', 'spells', 'features', 'conditions'] as const;
  let hasAtLeastOneBucket = false;

  for (const key of buckets) {
    const val = cleaned[key];
    if (val === undefined) continue;
    if (!Array.isArray(val)) {
      throw new Error(`Homebrew field "${key}" must be an array.`);
    }
    hasAtLeastOneBucket = true;
    for (const entry of val) {
      if (
        !isPlainObject(entry) ||
        typeof entry.id !== 'string' ||
        entry.id.trim().length === 0 ||
        typeof entry.name !== 'string' ||
        entry.name.trim().length === 0
      ) {
        throw new Error(`Every entry in homebrew "${key}" must contain non-empty string "id" and "name".`);
      }
    }
  }

  if (requireAtLeastOneBucket && !hasAtLeastOneBucket) {
    throw new Error('Imported homebrew pack must define at least one array among items, spells, features, or conditions.');
  }

  return cleaned as Partial<HomebrewLibrary>;
}

/**
 * Validates and normalizes an imported character JSON payload into a safe partial CharacterState.
 * Preserves full backward compatibility for older or partial character exports.
 */
export function parseAndValidateProfileJson(rawJson: string): Partial<CharacterState> {
  const cleaned = safeParseLimitedJson(rawJson, 'character JSON', MAX_IMPORT_BYTES);
  return validateProfileObject(cleaned);
}

/**
 * Validates an imported campaign Homebrew JSON pack.
 */
export function parseAndValidateHomebrewJson(rawJson: string): Partial<HomebrewLibrary> {
  const cleaned = safeParseLimitedJson(rawJson, 'homebrew JSON pack', MAX_IMPORT_BYTES);
  return validateHomebrewObject(cleaned, true);
}

/**
 * Validates a full backup JSON bundle containing all character profiles and campaign homebrew.
 */
export function parseAndValidateFullBackupJson(rawJson: string): FullBackupPayload {
  const cleaned = safeParseLimitedJson(rawJson, 'full backup JSON', MAX_BACKUP_BYTES);
  if (!isPlainObject(cleaned)) {
    throw new Error('Backup file must be a JSON object.');
  }
  if (cleaned.format !== undefined && cleaned.format !== 'hoa-full-backup') {
    throw new Error('Unrecognized backup format. Expected a Heroes of Azeroth full backup JSON.');
  }
  if (!Array.isArray(cleaned.profiles)) {
    throw new Error('Backup JSON must include a "profiles" array.');
  }

  const normalizedProfiles = cleaned.profiles.map((entry, idx) =>
    validateProfileObject(entry, `Backup profile #${idx + 1}`)
  ) as CharacterState[];

  let normalizedHomebrew: HomebrewLibrary;
  if (cleaned.homebrew === undefined) {
    normalizedHomebrew = {
      items: [],
      spells: [],
      features: [],
      conditions: [],
      updatedAt: new Date().toISOString(),
    };
  } else {
    const hb = validateHomebrewObject(cleaned.homebrew, false);
    normalizedHomebrew = {
      items: Array.isArray(hb.items) ? hb.items : [],
      spells: Array.isArray(hb.spells) ? hb.spells : [],
      features: Array.isArray(hb.features) ? hb.features : [],
      conditions: Array.isArray(hb.conditions) ? hb.conditions : [],
      updatedAt: typeof hb.updatedAt === 'string' ? hb.updatedAt : new Date().toISOString(),
    };
  }

  return {
    format: 'hoa-full-backup',
    version: 1,
    exportedAt: typeof cleaned.exportedAt === 'string' ? cleaned.exportedAt : new Date().toISOString(),
    profiles: normalizedProfiles,
    homebrew: normalizedHomebrew,
  };
}
