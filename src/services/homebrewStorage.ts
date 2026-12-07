import type { HomebrewLibrary } from '../types/index.js';
import { parseAndValidateHomebrewJson } from './importValidation.js';
import { safeGetLocalStorageItem, safeSetLocalStorageItem } from './localStorageUtils.js';

const LS_HOMEBREW_KEY = 'hoa.homebrew.v1';

export function emptyHomebrewLibrary(): HomebrewLibrary {
  return {
    items: [],
    spells: [],
    features: [],
    conditions: [],
    updatedAt: new Date().toISOString(),
  };
}

export async function loadHomebrewLibrary(): Promise<HomebrewLibrary> {
  try {
    const raw = safeGetLocalStorageItem(LS_HOMEBREW_KEY);
    if (!raw) return emptyHomebrewLibrary();
    const parsed = JSON.parse(raw) as Partial<HomebrewLibrary>;
    return {
      items: Array.isArray(parsed.items) ? parsed.items : [],
      spells: Array.isArray(parsed.spells) ? parsed.spells : [],
      features: Array.isArray(parsed.features) ? parsed.features : [],
      conditions: Array.isArray(parsed.conditions) ? parsed.conditions : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
    };
  } catch {
    return emptyHomebrewLibrary();
  }
}

export async function saveHomebrewLibrary(lib: HomebrewLibrary): Promise<HomebrewLibrary> {
  const normalized: HomebrewLibrary = {
    items: lib.items ?? [],
    spells: lib.spells ?? [],
    features: lib.features ?? [],
    conditions: lib.conditions ?? [],
    updatedAt: new Date().toISOString(),
  };
  safeSetLocalStorageItem(LS_HOMEBREW_KEY, JSON.stringify(normalized));
  return normalized;
}

export async function exportHomebrewPackJson(): Promise<{ canceled: boolean; filePath?: string }> {
  const lib = await loadHomebrewLibrary();
  const blob = new Blob([JSON.stringify(lib, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'azeroth-homebrew-pack.json';
  a.click();
  URL.revokeObjectURL(url);
  return { canceled: false, filePath: a.download };
}

export async function importHomebrewPackJson(
  file?: File
): Promise<{ canceled: boolean; library?: HomebrewLibrary }> {
  if (!file) return { canceled: true };
  const text = await file.text();
  const parsed = parseAndValidateHomebrewJson(text);
  const cur = await loadHomebrewLibrary();
  const mergeById = <T extends { id: string }>(a: T[], b: T[] | undefined) => {
    if (!Array.isArray(b)) return a;
    const m = new Map(a.map((x) => [x.id, x]));
    for (const x of b) {
      if (x && typeof x.id === 'string') m.set(x.id, x);
    }
    return Array.from(m.values());
  };
  const next = await saveHomebrewLibrary({
    items: mergeById(cur.items, parsed.items),
    spells: mergeById(cur.spells, parsed.spells),
    features: mergeById(cur.features, parsed.features),
    conditions: mergeById(cur.conditions, parsed.conditions),
    updatedAt: new Date().toISOString(),
  });
  return { canceled: false, library: next };
}
