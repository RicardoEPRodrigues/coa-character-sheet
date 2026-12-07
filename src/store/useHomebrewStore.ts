import { create } from 'zustand';
import type {
  CustomConditionEntry,
  CustomFeatureEntry,
  CustomItemEntry,
  CustomSpellEntry,
  HomebrewLibrary,
} from '../types/index.js';
import { setCompendiumHomebrew } from '../engine/index.js';
import * as hbStorage from '../services/homebrewStorage.js';

interface HomebrewStoreState {
  library: HomebrewLibrary;
  loaded: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  clearError: () => void;
  upsertItem: (item: CustomItemEntry) => Promise<void>;
  upsertSpell: (spell: CustomSpellEntry) => Promise<void>;
  upsertFeature: (feature: CustomFeatureEntry) => Promise<void>;
  upsertCondition: (condition: CustomConditionEntry) => Promise<void>;
  removeEntry: (kind: 'item' | 'spell' | 'feature' | 'condition', id: string) => Promise<void>;
  exportPack: () => Promise<{ canceled: boolean; filePath?: string }>;
  importPack: (file?: File) => Promise<{ canceled: boolean; library?: HomebrewLibrary }>;
}

function upsertById<T extends { id: string }>(list: T[], entry: T): T[] {
  const idx = list.findIndex((x) => x.id === entry.id);
  if (idx >= 0) {
    const copy = [...list];
    copy[idx] = entry;
    return copy;
  }
  return [entry, ...list];
}

export const useHomebrewStore = create<HomebrewStoreState>((set, get) => ({
  library: hbStorage.emptyHomebrewLibrary(),
  loaded: false,
  error: null,

  clearError: () => set({ error: null }),

  initialize: async () => {
    const lib = await hbStorage.loadHomebrewLibrary();
    setCompendiumHomebrew(lib);
    set({ library: lib, loaded: true });
  },

  upsertItem: async (item) => {
    const cur = get().library;
    const saved = await hbStorage.saveHomebrewLibrary({
      ...cur,
      items: upsertById(cur.items, item),
    });
    setCompendiumHomebrew(saved);
    set({ library: saved });
  },

  upsertSpell: async (spell) => {
    const cur = get().library;
    const saved = await hbStorage.saveHomebrewLibrary({
      ...cur,
      spells: upsertById(cur.spells, spell),
    });
    setCompendiumHomebrew(saved);
    set({ library: saved });
  },

  upsertFeature: async (feature) => {
    const cur = get().library;
    const saved = await hbStorage.saveHomebrewLibrary({
      ...cur,
      features: upsertById(cur.features, feature),
    });
    setCompendiumHomebrew(saved);
    set({ library: saved });
  },

  upsertCondition: async (condition) => {
    const cur = get().library;
    const saved = await hbStorage.saveHomebrewLibrary({
      ...cur,
      conditions: upsertById(cur.conditions, condition),
    });
    setCompendiumHomebrew(saved);
    set({ library: saved });
  },

  removeEntry: async (kind, id) => {
    const cur = get().library;
    const next: HomebrewLibrary = {
      ...cur,
      items: kind === 'item' ? cur.items.filter((x) => x.id !== id) : cur.items,
      spells: kind === 'spell' ? cur.spells.filter((x) => x.id !== id) : cur.spells,
      features: kind === 'feature' ? cur.features.filter((x) => x.id !== id) : cur.features,
      conditions: kind === 'condition' ? cur.conditions.filter((x) => x.id !== id) : cur.conditions,
    };
    const saved = await hbStorage.saveHomebrewLibrary(next);
    setCompendiumHomebrew(saved);
    set({ library: saved });
  },

  exportPack: async () => hbStorage.exportHomebrewPackJson(),

  importPack: async (file) => {
    set({ error: null });
    try {
      const res = await hbStorage.importHomebrewPackJson(file);
      if (!res.canceled && res.library) {
        setCompendiumHomebrew(res.library);
        set({ library: res.library });
      }
      return res;
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to import homebrew JSON pack.' });
      return { canceled: true };
    }
  },
}));
