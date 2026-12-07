import { create } from 'zustand';
import type {
  CharacterState,
  DiceRollEntry,
  FactionId,
  LevelUpChoice,
  ProfileSummary,
  ProfileThemePreference,
} from '../types/index.js';
import { commitLevelUp, stepDownLevel } from '../engine/index.js';
import {
  getAutoClassAccentForCharacter,
  getAutoFactionFrameForCharacter,
  getAutoThemeForCharacter,
} from '../themes/themeRegistry.js';
import * as storage from '../services/profileStorage.js';
import * as backupStorage from '../services/backupStorage.js';
import { createCustomStubProfile, createProfileFromPreset, DEMO_PRESETS } from './starterProfiles.js';
import { useHomebrewStore } from './useHomebrewStore.js';
import { useThemeStore } from './useThemeStore.js';

export type ShellView = 'hub' | 'character' | 'gallery';
export type SheetPage = 'core' | 'gear' | 'powers' | 'bio' | 'all';

let saveTimer: ReturnType<typeof setTimeout> | null = null;
let pendingCharacterToSave: CharacterState | null = null;

interface ProfileStoreState {
  profiles: ProfileSummary[];
  activeProfileId: string | null;
  activeCharacter: CharacterState | null;
  activeView: ShellView;
  sheetPage: SheetPage;
  loading: boolean;
  saving: boolean;
  storageInfo: { mode: 'browser-localStorage' | 'memory-fallback'; profilesDir: string };
  statusMessage: string | null;
  error: string | null;
  rollHistory: DiceRollEntry[];

  initialize: () => Promise<void>;
  setView: (view: ShellView) => void;
  setSheetPage: (page: SheetPage) => void;
  clearNotice: () => void;

  flushPendingSave: () => Promise<void>;
  updateActiveCharacter: (updater: (prev: CharacterState) => CharacterState) => void;
  createFullCharacter: (character: CharacterState) => Promise<void>;
  commitActiveLevelUp: (choice: LevelUpChoice) => Promise<void>;
  revertActiveLevel: () => Promise<void>;

  selectProfile: (id: string, targetView?: ShellView) => Promise<void>;
  createPresetProfile: (presetId: string, customName?: string) => Promise<void>;
  createStubProfile: (opts: {
    name: string;
    faction: FactionId;
    raceId: string;
    subraceId?: string;
    specialHeritageId?: string;
    classId: string;
  }) => Promise<void>;
  seedDemoRoster: () => Promise<void>;
  duplicateProfile: (id: string) => Promise<void>;
  renameProfile: (id: string, newName: string) => Promise<void>;
  deleteProfile: (id: string) => Promise<void>;
  exportProfile: (id: string) => Promise<void>;
  importProfile: (file?: File) => Promise<void>;
  exportFullBackup: () => Promise<void>;
  restoreFullBackup: (file: File) => Promise<void>;
  updateActiveThemePreference: (pref: Partial<ProfileThemePreference>) => Promise<void>;

  recordRoll: (
    label: string,
    detail: string,
    total: number,
    advState?: 'advantage' | 'disadvantage' | 'normal',
    natFlag?: 'nat20' | 'nat1'
  ) => void;
  clearRolls: () => void;
}

export const useProfileStore = create<ProfileStoreState>((set, get) => ({
  profiles: [],
  activeProfileId: null,
  activeCharacter: null,
  activeView: 'hub',
  sheetPage: 'core',
  loading: true,
  saving: false,
  storageInfo: { mode: 'browser-localStorage', profilesDir: 'initializing...' },
  statusMessage: null,
  error: null,
  rollHistory: [],

  initialize: async () => {
    set({ loading: true, error: null });
    try {
      const [info, list] = await Promise.all([storage.getStorageInfo(), storage.listProfiles()]);
      let activeChar: CharacterState | null = null;
      let activeId: string | null = null;

      if (list.length > 0) {
        activeId = list[0].id;
        activeChar = await storage.loadProfile(activeId);
        useThemeStore.getState().syncFromCharacter(activeChar);
      } else {
        useThemeStore.getState().syncFromCharacter(null);
      }

      set({
        storageInfo: info,
        profiles: list,
        activeProfileId: activeId,
        activeCharacter: activeChar,
        activeView: activeChar ? 'character' : 'hub',
        sheetPage: 'core',
        rollHistory: activeChar?.rollHistory ?? [],
        loading: false,
      });
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Failed to initialize profiles.',
      });
    }
  },

  setView: (view) => set({ activeView: view }),
  setSheetPage: (page) => set({ sheetPage: page, activeView: 'character' }),
  clearNotice: () => set({ statusMessage: null, error: null }),

  flushPendingSave: async () => {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = null;
    }
    if (!pendingCharacterToSave) return;
    const toWrite = pendingCharacterToSave;
    pendingCharacterToSave = null;
    set({ saving: true });
    try {
      await storage.saveProfile(toWrite);
      const list = await storage.listProfiles();
      set({ profiles: list, saving: false });
    } catch (err) {
      set({
        saving: false,
        error: err instanceof Error ? err.message : 'Failed to save profile changes.',
      });
    }
  },

  updateActiveCharacter: (updater) => {
    const prev = get().activeCharacter;
    if (!prev) return;
    const rawNext = updater(prev);
    const identityChanged =
      rawNext.raceId !== prev.raceId ||
      rawNext.subraceId !== prev.subraceId ||
      rawNext.specialHeritageId !== prev.specialHeritageId ||
      rawNext.faction !== prev.faction;
    const classChanged = rawNext.classes[0]?.classId !== prev.classes[0]?.classId;

    let nextThemePref = rawNext.themePreference;
    if (identityChanged || classChanged) {
      const curFactionMode = nextThemePref?.factionThemeMode ?? 'auto';
      const curMode = nextThemePref?.mode ?? 'auto';
      const curClassMode = nextThemePref?.classAccentMode ?? 'auto';
      nextThemePref = {
        factionThemeMode: curFactionMode,
        factionThemeId:
          curFactionMode === 'auto'
            ? getAutoFactionFrameForCharacter(rawNext)
            : (nextThemePref?.factionThemeId ?? getAutoFactionFrameForCharacter(rawNext)),
        themeId: curMode === 'auto' ? getAutoThemeForCharacter(rawNext) : (nextThemePref?.themeId ?? getAutoThemeForCharacter(rawNext)),
        mode: curMode,
        classAccentMode: curClassMode,
        classAccentId:
          curClassMode === 'auto'
            ? getAutoClassAccentForCharacter(rawNext)
            : curClassMode === 'none'
              ? 'none'
              : (nextThemePref?.classAccentId ?? getAutoClassAccentForCharacter(rawNext)),
      };
    }

    const next: CharacterState = {
      ...rawNext,
      ...(nextThemePref ? { themePreference: nextThemePref } : {}),
      updatedAt: new Date().toISOString(),
    };
    pendingCharacterToSave = next;
    set({ activeCharacter: next });

    if (identityChanged || classChanged) {
      useThemeStore.getState().syncFromCharacter(next);
    }

    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      void get().flushPendingSave();
    }, 300);
  },

  createFullCharacter: async (character) => {
    await get().flushPendingSave();
    try {
      await storage.saveProfile(character);
      const list = await storage.listProfiles();
      useThemeStore.getState().syncFromCharacter(character);
      set({
        profiles: list,
        activeProfileId: character.id,
        activeCharacter: character,
        activeView: 'character',
        sheetPage: 'core',
        rollHistory: character.rollHistory ?? [],
        error: null,
        statusMessage: `Created ${character.name}`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to create character profile.' });
    }
  },

  commitActiveLevelUp: async (choice) => {
    await get().flushPendingSave();
    const active = get().activeCharacter;
    if (!active) return;
    try {
      const leveled = commitLevelUp(active, choice);
      await storage.saveProfile(leveled);
      const list = await storage.listProfiles();
      useThemeStore.getState().syncFromCharacter(leveled);
      const newTotal = leveled.classes.reduce((s, c) => s + c.level, 0);
      set({
        profiles: list,
        activeCharacter: leveled,
        statusMessage: `${leveled.name} advanced to Level ${newTotal}!`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to commit level-up.' });
    }
  },

  revertActiveLevel: async () => {
    await get().flushPendingSave();
    const active = get().activeCharacter;
    if (!active || active.levelHistory.length === 0) return;
    try {
      const reverted = stepDownLevel(active);
      await storage.saveProfile(reverted);
      const list = await storage.listProfiles();
      useThemeStore.getState().syncFromCharacter(reverted);
      const newTotal = reverted.classes.reduce((s, c) => s + c.level, 0);
      set({
        profiles: list,
        activeCharacter: reverted,
        statusMessage: `Reverted ${reverted.name} back to Level ${newTotal}.`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to revert last level.' });
    }
  },

  selectProfile: async (id, targetView) => {
    await get().flushPendingSave();
    set({ error: null });
    try {
      const char = await storage.loadProfile(id);
      useThemeStore.getState().syncFromCharacter(char);
      set((state) => ({
        activeProfileId: id,
        activeCharacter: char,
        activeView: targetView ?? state.activeView,
        rollHistory: char.rollHistory ?? [],
        statusMessage: `Switched to ${char.name}`,
      }));
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to load profile.' });
    }
  },

  createPresetProfile: async (presetId, customName) => {
    await get().flushPendingSave();
    try {
      const char = createProfileFromPreset(presetId, customName);
      await storage.saveProfile(char);
      const list = await storage.listProfiles();
      useThemeStore.getState().syncFromCharacter(char);
      set({
        profiles: list,
        activeProfileId: char.id,
        activeCharacter: char,
        activeView: 'character',
        sheetPage: 'core',
        error: null,
        statusMessage: `Created ${char.name}`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to create preset hero.' });
    }
  },

  createStubProfile: async (opts) => {
    await get().flushPendingSave();
    try {
      const char = createCustomStubProfile(opts);
      await storage.saveProfile(char);
      const list = await storage.listProfiles();
      useThemeStore.getState().syncFromCharacter(char);
      set({
        profiles: list,
        activeProfileId: char.id,
        activeCharacter: char,
        activeView: 'character',
        sheetPage: 'core',
        error: null,
        statusMessage: `Created ${char.name}`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to create hero profile.' });
    }
  },

  seedDemoRoster: async () => {
    await get().flushPendingSave();
    try {
      let lastCreated: CharacterState | null = null;
      for (const preset of DEMO_PRESETS) {
        const char = createProfileFromPreset(preset.id);
        await storage.saveProfile(char);
        lastCreated = char;
      }
      const list = await storage.listProfiles();
      if (lastCreated) {
        useThemeStore.getState().syncFromCharacter(lastCreated);
      }
      set({
        profiles: list,
        activeProfileId: lastCreated?.id ?? null,
        activeCharacter: lastCreated,
        activeView: lastCreated ? 'character' : 'hub',
        sheetPage: 'core',
        error: null,
        statusMessage: `Seeded ${DEMO_PRESETS.length} sample Warcraft heroes.`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to seed sample heroes.' });
    }
  },

  duplicateProfile: async (id) => {
    await get().flushPendingSave();
    try {
      const copy = await storage.duplicateProfile(id);
      const list = await storage.listProfiles();
      useThemeStore.getState().syncFromCharacter(copy);
      set({
        profiles: list,
        activeProfileId: copy.id,
        activeCharacter: copy,
        error: null,
        statusMessage: `Duplicated as ${copy.name}`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to duplicate profile.' });
    }
  },

  renameProfile: async (id, newName) => {
    await get().flushPendingSave();
    const trimmed = newName.trim();
    if (!trimmed) return;
    try {
      const loaded = get().activeProfileId === id && get().activeCharacter ? get().activeCharacter! : await storage.loadProfile(id);
      const updated: CharacterState = { ...loaded, name: trimmed, updatedAt: new Date().toISOString() };
      await storage.saveProfile(updated);
      const list = await storage.listProfiles();
      set((state) => ({
        profiles: list,
        activeCharacter: state.activeProfileId === id ? updated : state.activeCharacter,
        error: null,
        statusMessage: `Renamed to ${trimmed}`,
      }));
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to rename profile.' });
    }
  },

  deleteProfile: async (id) => {
    await get().flushPendingSave();
    const list = await storage.deleteProfile(id);
    const wasActive = get().activeProfileId === id;
    if (wasActive) {
      if (list.length > 0) {
        const nextChar = await storage.loadProfile(list[0].id);
        useThemeStore.getState().syncFromCharacter(nextChar);
        set({
          profiles: list,
          activeProfileId: nextChar.id,
          activeCharacter: nextChar,
          statusMessage: 'Profile deleted.',
        });
      } else {
        useThemeStore.getState().syncFromCharacter(null);
        set({
          profiles: list,
          activeProfileId: null,
          activeCharacter: null,
          activeView: 'hub',
          statusMessage: 'Profile deleted.',
        });
      }
    } else {
      set({ profiles: list, statusMessage: 'Profile deleted.' });
    }
  },

  exportProfile: async (id) => {
    await get().flushPendingSave();
    try {
      const res = await storage.exportProfileJson(id);
      if (!res.canceled) {
        set({ statusMessage: `Exported JSON${res.filePath ? ` to ${res.filePath}` : ''}` });
      }
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to export profile.' });
    }
  },

  importProfile: async (file) => {
    await get().flushPendingSave();
    try {
      const res = await storage.importProfileJson(file);
      if (res.canceled || !res.character) return;
      const list = await storage.listProfiles();
      useThemeStore.getState().syncFromCharacter(res.character);
      set({
        profiles: list,
        activeProfileId: res.character.id,
        activeCharacter: res.character,
        activeView: 'character',
        sheetPage: 'core',
        statusMessage: `Imported ${res.character.name}`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to import profile JSON.' });
    }
  },

  exportFullBackup: async () => {
    await get().flushPendingSave();
    try {
      const res = await backupStorage.exportFullBackupJson();
      set({
        error: null,
        statusMessage: `Exported backup (${res.profilesCount} hero${res.profilesCount === 1 ? '' : 'es'}, ${res.homebrewCount} homebrew entries) -> ${res.fileName}`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to export full backup JSON.' });
    }
  },

  restoreFullBackup: async (file) => {
    await get().flushPendingSave();
    try {
      const res = await backupStorage.restoreFullBackupJson(file);
      const list = await storage.listProfiles();
      await useHomebrewStore.getState().initialize();

      let nextActiveChar = get().activeCharacter;
      let nextActiveId = get().activeProfileId;
      let nextView = get().activeView;

      if (res.firstProfileId) {
        const targetId = nextActiveId && list.some((p) => p.id === nextActiveId) ? nextActiveId : res.firstProfileId;
        nextActiveChar = await storage.loadProfile(targetId);
        nextActiveId = nextActiveChar.id;
        nextView = 'character';
        useThemeStore.getState().syncFromCharacter(nextActiveChar);
      }

      set({
        profiles: list,
        activeProfileId: nextActiveId,
        activeCharacter: nextActiveChar,
        activeView: nextView,
        error: null,
        statusMessage: `Restored ${res.profilesRestored} hero${res.profilesRestored === 1 ? '' : 'es'} & merged ${res.homebrewEntriesMerged} homebrew entries.`,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to restore backup JSON.' });
    }
  },

  updateActiveThemePreference: async (prefPatch) => {
    await get().flushPendingSave();
    const active = get().activeCharacter;
    const themeStore = useThemeStore.getState();
    if (!active) {
      if (prefPatch.factionThemeMode !== undefined || prefPatch.factionThemeId !== undefined) {
        const nextFactionMode = prefPatch.factionThemeMode ?? themeStore.factionThemeMode;
        if (nextFactionMode === 'auto') {
          themeStore.setFactionThemeMode('auto', null);
        } else {
          themeStore.setFactionTheme(prefPatch.factionThemeId ?? themeStore.factionThemeId, 'manual');
        }
      }
      if (prefPatch.themeId !== undefined || prefPatch.mode !== undefined) {
        themeStore.setTheme(prefPatch.themeId ?? themeStore.themeId, prefPatch.mode ?? themeStore.mode);
      }
      if (prefPatch.classAccentMode !== undefined || prefPatch.classAccentId !== undefined) {
        const nextClassMode = prefPatch.classAccentMode ?? themeStore.classAccentMode;
        if (nextClassMode === 'none' || nextClassMode === 'auto') {
          themeStore.setClassAccentMode(nextClassMode, null);
        } else {
          themeStore.setClassAccent(prefPatch.classAccentId ?? themeStore.classAccentId, 'manual');
        }
      }
      return;
    }

    const prevPref = active.themePreference ?? {
      factionThemeMode: 'auto' as const,
      factionThemeId: getAutoFactionFrameForCharacter(active),
      themeId: getAutoThemeForCharacter(active),
      mode: 'auto' as const,
      classAccentMode: 'auto' as const,
      classAccentId: getAutoClassAccentForCharacter(active),
    };
    const merged: ProfileThemePreference = {
      ...prevPref,
      ...prefPatch,
    };
    if ((merged.factionThemeMode ?? 'auto') === 'auto') {
      merged.factionThemeMode = 'auto';
      merged.factionThemeId = getAutoFactionFrameForCharacter(active);
    }
    if (merged.mode === 'auto') {
      merged.themeId = getAutoThemeForCharacter(active);
    }
    if (merged.classAccentMode === 'auto') {
      merged.classAccentId = getAutoClassAccentForCharacter(active);
    } else if (merged.classAccentMode === 'none') {
      merged.classAccentId = 'none';
    }

    const updated: CharacterState = {
      ...active,
      themePreference: merged,
      updatedAt: new Date().toISOString(),
    };
    try {
      await storage.saveProfile(updated);
      const list = await storage.listProfiles();
      useThemeStore.getState().syncFromCharacter(updated);
      set({
        profiles: list,
        activeCharacter: updated,
        error: null,
      });
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Failed to save theme preference.' });
    }
  },

  recordRoll: (label, detail, total, advState, natFlag) => {
    const entry: DiceRollEntry = {
      id: `roll_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      label,
      detail,
      total,
      ...(advState && advState !== 'normal' ? { advState } : {}),
      ...(natFlag ? { natFlag } : {}),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    };
    const nextRolls = [entry, ...get().rollHistory].slice(0, 25);
    set({ rollHistory: nextRolls });
    if (get().activeCharacter) {
      get().updateActiveCharacter((prev) => ({
        ...prev,
        rollHistory: nextRolls,
      }));
    }
  },

  clearRolls: () => {
    set({ rollHistory: [] });
    if (get().activeCharacter) {
      get().updateActiveCharacter((prev) => ({
        ...prev,
        rollHistory: [],
      }));
    }
  },
}));
