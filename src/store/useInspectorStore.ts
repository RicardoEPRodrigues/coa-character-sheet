import { create } from 'zustand';
import type { CompendiumCategory, CompendiumEntry } from '../engine/index.js';

export interface InspectorAction {
  label: string;
  variant?: 'primary' | 'danger' | 'neutral';
  onClick: () => void;
}

interface InspectorStoreState {
  inspectedEntry: CompendiumEntry | null;
  inspectedActions: InspectorAction[];
  compendiumOpen: boolean;
  compendiumCategory: CompendiumCategory | 'all';
  /** Opens the compendium filtered to homebrew entries (e.g. Homebrew › Manage library). */
  compendiumHomebrewOnly: boolean;
  levelUpOpen: boolean;

  openInspector: (entry: CompendiumEntry, actions?: InspectorAction[]) => void;
  closeInspector: () => void;
  openCompendium: (category?: CompendiumCategory | 'all', opts?: { homebrewOnly?: boolean }) => void;
  closeCompendium: () => void;
  toggleCompendium: () => void;
  openLevelUp: () => void;
  closeLevelUp: () => void;
}

export const useInspectorStore = create<InspectorStoreState>((set) => ({
  inspectedEntry: null,
  inspectedActions: [],
  compendiumOpen: false,
  compendiumCategory: 'all',
  compendiumHomebrewOnly: false,
  levelUpOpen: false,

  openInspector: (entry, actions = []) =>
    set({ inspectedEntry: entry, inspectedActions: actions }),
  closeInspector: () =>
    set({ inspectedEntry: null, inspectedActions: [] }),
  openCompendium: (category = 'all', opts) =>
    set({ compendiumOpen: true, compendiumCategory: category, compendiumHomebrewOnly: Boolean(opts?.homebrewOnly) }),
  closeCompendium: () => set({ compendiumOpen: false }),
  toggleCompendium: () => set((s) => ({ compendiumOpen: !s.compendiumOpen, compendiumHomebrewOnly: false })),
  openLevelUp: () => set({ levelUpOpen: true }),
  closeLevelUp: () => set({ levelUpOpen: false }),
}));
