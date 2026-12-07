import { create } from 'zustand';
import type {
  CharacterState,
  ClassAccentMode,
  FactionId,
  FactionThemeMode,
  ProfileThemePreference,
  ThemeMode,
} from '../types/index.js';
import {
  getAutoClassAccentForCharacter,
  getAutoFactionFrameForCharacter,
  getAutoThemeForCharacter,
  getClassAccentMeta,
  getFactionFrameMeta,
  getThemeMeta,
  isRegisteredSheetThemeId,
} from '../themes/themeRegistry.js';

interface ThemeStoreState {
  factionThemeId: FactionId;
  factionThemeMode: FactionThemeMode;
  themeId: string;
  mode: ThemeMode;
  classAccentId: string;
  classAccentMode: ClassAccentMode;
  applyDomTheme: (themeId: string) => void;
  setFactionTheme: (factionThemeId: FactionId, factionThemeMode?: FactionThemeMode) => ProfileThemePreference;
  setFactionThemeMode: (factionThemeMode: FactionThemeMode, activeCharacter?: CharacterState | null) => ProfileThemePreference;
  setTheme: (themeId: string, mode?: ThemeMode) => ProfileThemePreference;
  setMode: (mode: ThemeMode, activeCharacter?: CharacterState | null) => ProfileThemePreference;
  setClassAccent: (classAccentId: string, classAccentMode?: ClassAccentMode) => ProfileThemePreference;
  setClassAccentMode: (classAccentMode: ClassAccentMode, activeCharacter?: CharacterState | null) => ProfileThemePreference;
  syncFromCharacter: (character: CharacterState | null) => void;
}

function writeDomFaction(factionId: string): FactionId {
  const validId = getFactionFrameMeta(factionId).id;
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-faction', validId);
  }
  return validId;
}

function writeDomTheme(themeId: string): string {
  const validId = getThemeMeta(themeId).id;
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', validId);
  }
  return validId;
}

function writeDomClassAccent(classAccentId: string): string {
  const validId =
    classAccentId && classAccentId !== 'none'
      ? (getClassAccentMeta(classAccentId)?.id ?? 'none')
      : 'none';
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-class-accent', validId);
  }
  return validId;
}

export const useThemeStore = create<ThemeStoreState>((set, get) => ({
  factionThemeId: 'neutral',
  factionThemeMode: 'auto',
  themeId: 'base-simple',
  mode: 'auto',
  classAccentId: 'none',
  classAccentMode: 'auto',

  applyDomTheme: (themeId) => {
    const validId = writeDomTheme(themeId);
    set({ themeId: validId });
  },

  setFactionTheme: (factionThemeId, factionThemeMode = 'manual') => {
    const validFaction = writeDomFaction(factionThemeId);
    set({ factionThemeId: validFaction, factionThemeMode });
    return {
      factionThemeMode,
      factionThemeId: validFaction,
      themeId: get().themeId,
      mode: get().mode,
      classAccentMode: get().classAccentMode,
      classAccentId: get().classAccentId,
    };
  },

  setFactionThemeMode: (factionThemeMode, activeCharacter) => {
    let nextId = get().factionThemeId;
    if (factionThemeMode === 'auto') {
      nextId = writeDomFaction(activeCharacter ? getAutoFactionFrameForCharacter(activeCharacter) : 'neutral');
    } else {
      nextId = writeDomFaction(nextId);
    }
    set({ factionThemeId: nextId, factionThemeMode });
    return {
      factionThemeMode,
      factionThemeId: nextId,
      themeId: get().themeId,
      mode: get().mode,
      classAccentMode: get().classAccentMode,
      classAccentId: get().classAccentId,
    };
  },

  setTheme: (themeId, mode = 'manual') => {
    const validId = writeDomTheme(themeId);
    set({ themeId: validId, mode });
    return {
      factionThemeMode: get().factionThemeMode,
      factionThemeId: get().factionThemeId,
      themeId: validId,
      mode,
      classAccentMode: get().classAccentMode,
      classAccentId: get().classAccentId,
    };
  },

  setMode: (mode, activeCharacter) => {
    const { factionThemeMode, factionThemeId, classAccentMode, classAccentId } = get();
    if (mode === 'auto' && activeCharacter) {
      const autoId = writeDomTheme(getAutoThemeForCharacter(activeCharacter));
      set({ themeId: autoId, mode: 'auto' });
      return { factionThemeMode, factionThemeId, themeId: autoId, mode: 'auto', classAccentMode, classAccentId };
    }
    const currentId = get().themeId;
    set({ mode });
    return { factionThemeMode, factionThemeId, themeId: currentId, mode, classAccentMode, classAccentId };
  },

  setClassAccent: (classAccentId, classAccentMode = 'manual') => {
    const validClass =
      classAccentMode === 'none'
        ? writeDomClassAccent('none')
        : writeDomClassAccent(classAccentId);
    set({ classAccentId: validClass, classAccentMode });
    return {
      factionThemeMode: get().factionThemeMode,
      factionThemeId: get().factionThemeId,
      themeId: get().themeId,
      mode: get().mode,
      classAccentMode,
      classAccentId: validClass,
    };
  },

  setClassAccentMode: (classAccentMode, activeCharacter) => {
    let nextId = get().classAccentId;
    if (classAccentMode === 'none') {
      nextId = writeDomClassAccent('none');
    } else if (classAccentMode === 'auto') {
      nextId = writeDomClassAccent(activeCharacter ? getAutoClassAccentForCharacter(activeCharacter) : 'none');
    } else {
      nextId = writeDomClassAccent(nextId);
    }
    set({ classAccentId: nextId, classAccentMode });
    return {
      factionThemeMode: get().factionThemeMode,
      factionThemeId: get().factionThemeId,
      themeId: get().themeId,
      mode: get().mode,
      classAccentMode,
      classAccentId: nextId,
    };
  },

  syncFromCharacter: (character) => {
    if (!character) {
      const nextFactionId = get().factionThemeMode === 'auto' ? writeDomFaction('neutral') : get().factionThemeId;
      const nextThemeId = get().mode === 'auto' ? writeDomTheme('base-simple') : get().themeId;
      const nextClassId = get().classAccentMode === 'auto' ? writeDomClassAccent('none') : get().classAccentId;
      set({ factionThemeId: nextFactionId, themeId: nextThemeId, classAccentId: nextClassId });
      return;
    }

    const pref = character.themePreference;
    const targetFactionMode: FactionThemeMode = pref?.factionThemeMode ?? 'auto';
    const targetFaction =
      targetFactionMode === 'manual' && pref?.factionThemeId
        ? pref.factionThemeId
        : getAutoFactionFrameForCharacter(character);

    const hasValidManualTheme =
      pref?.mode === 'manual' && Boolean(pref?.themeId) && isRegisteredSheetThemeId(pref.themeId);
    const targetMode: ThemeMode = hasValidManualTheme ? 'manual' : 'auto';
    const targetTheme = hasValidManualTheme
      ? pref!.themeId
      : getAutoThemeForCharacter(character);

    const targetClassMode: ClassAccentMode = pref?.classAccentMode ?? 'auto';
    let targetClassAccent = 'none';
    if (targetClassMode === 'none') {
      targetClassAccent = 'none';
    } else if (targetClassMode === 'manual' && pref?.classAccentId) {
      targetClassAccent = pref.classAccentId;
    } else {
      targetClassAccent = getAutoClassAccentForCharacter(character);
    }

    const validFaction = writeDomFaction(targetFaction);
    const validTheme = writeDomTheme(targetTheme);
    const validClass = writeDomClassAccent(targetClassAccent);
    set({
      factionThemeId: validFaction,
      factionThemeMode: targetFactionMode,
      themeId: validTheme,
      mode: targetMode,
      classAccentId: validClass,
      classAccentMode: targetClassMode,
    });
  },
}));
