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
  levelUpOpen: boolean;

  openInspector: (entry: CompendiumEntry, actions?: InspectorAction[]) => void;
  closeInspector: () => void;
  openCompendium: (category?: CompendiumCategory | 'all') => void;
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
  levelUpOpen: false,

  openInspector: (entry, actions = []) =>
    set({ inspectedEntry: entry, inspectedActions: actions }),
  closeInspector: () =>
    set({ inspectedEntry: null, inspectedActions: [] }),
  openCompendium: (category = 'all') =>
    set({ compendiumOpen: true, compendiumCategory: category }),
  closeCompendium: () => set({ compendiumOpen: false }),
  toggleCompendium: () => set((s) => ({ compendiumOpen: !s.compendiumOpen })),
  openLevelUp: () => set({ levelUpOpen: true }),
  closeLevelUp: () => set({ levelUpOpen: false }),
}));
