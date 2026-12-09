import { create } from 'zustand';
import type {
  CharacterState,
  ColorModePreference,
  FactionId,
  FactionThemeMode,
  ProfileThemePreference,
  ThemeMode,
} from '../types/index.js';
import {
  getAutoFactionFrameForCharacter,
  getAutoThemeForCharacter,
  getFactionFrameMeta,
  getThemeMeta,
  isRegisteredSheetThemeId,
} from '../themes/themeRegistry.js';

export type ResolvedColorMode = 'light' | 'dark';

const COLOR_MODE_STORAGE_KEY = 'hoa-color-mode';

interface ThemeStoreState {
  /** App-wide colour mode preference (persisted per device). */
  colorMode: ColorModePreference;
  /** The mode actually applied (system resolved via prefers-color-scheme). */
  resolvedMode: ResolvedColorMode;
  /** Overall app palette. */
  factionThemeId: FactionId;
  factionThemeMode: FactionThemeMode;
  /** Race nameplate palette id (base-simple | race-* | variant-*). */
  themeId: string;
  mode: ThemeMode;
  setColorMode: (mode: ColorModePreference) => void;
  applyDomTheme: (themeId: string) => void;
  setFactionTheme: (factionThemeId: FactionId, factionThemeMode?: FactionThemeMode) => ProfileThemePreference;
  setFactionThemeMode: (factionThemeMode: FactionThemeMode, activeCharacter?: CharacterState | null) => ProfileThemePreference;
  setTheme: (themeId: string, mode?: ThemeMode) => ProfileThemePreference;
  setMode: (mode: ThemeMode, activeCharacter?: CharacterState | null) => ProfileThemePreference;
  syncFromCharacter: (character: CharacterState | null) => void;
}

function isColorModePreference(value: unknown): value is ColorModePreference {
  return value === 'light' || value === 'dark' || value === 'system';
}

function readStoredColorMode(): ColorModePreference {
  try {
    const raw = typeof window !== 'undefined' ? window.localStorage?.getItem(COLOR_MODE_STORAGE_KEY) : null;
    return isColorModePreference(raw) ? raw : 'system';
  } catch {
    return 'system';
  }
}

function writeStoredColorMode(mode: ColorModePreference): void {
  try {
    window.localStorage?.setItem(COLOR_MODE_STORAGE_KEY, mode);
  } catch {
    // Storage unavailable (privacy mode); the choice still applies for this session.
  }
}

function systemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function resolveColorMode(mode: ColorModePreference): ResolvedColorMode {
  if (mode === 'system') return systemPrefersDark() ? 'dark' : 'light';
  return mode;
}

function writeDomMode(mode: ResolvedColorMode): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-mode', mode);
  }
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

const initialColorMode = readStoredColorMode();
const initialResolved = resolveColorMode(initialColorMode);
writeDomMode(initialResolved);

export const useThemeStore = create<ThemeStoreState>((set, get) => {
  const pref = (): Omit<ProfileThemePreference, 'factionThemeMode' | 'factionThemeId' | 'themeId' | 'mode'> & ProfileThemePreference => ({
    factionThemeMode: get().factionThemeMode,
    factionThemeId: get().factionThemeId,
    themeId: get().themeId,
    mode: get().mode,
  });

  return {
    colorMode: initialColorMode,
    resolvedMode: initialResolved,
    factionThemeId: 'neutral',
    factionThemeMode: 'auto',
    themeId: 'base-simple',
    mode: 'auto',

    setColorMode: (colorMode) => {
      const valid = isColorModePreference(colorMode) ? colorMode : 'system';
      const resolvedMode = resolveColorMode(valid);
      writeStoredColorMode(valid);
      writeDomMode(resolvedMode);
      set({ colorMode: valid, resolvedMode });
    },

    applyDomTheme: (themeId) => {
      set({ themeId: writeDomTheme(themeId) });
    },

    setFactionTheme: (factionThemeId, factionThemeMode = 'manual') => {
      set({ factionThemeId: writeDomFaction(factionThemeId), factionThemeMode });
      return pref();
    },

    setFactionThemeMode: (factionThemeMode, activeCharacter) => {
      const nextId =
        factionThemeMode === 'auto'
          ? writeDomFaction(activeCharacter ? getAutoFactionFrameForCharacter(activeCharacter) : 'neutral')
          : writeDomFaction(get().factionThemeId);
      set({ factionThemeId: nextId, factionThemeMode });
      return pref();
    },

    setTheme: (themeId, mode = 'manual') => {
      set({ themeId: writeDomTheme(themeId), mode });
      return pref();
    },

    setMode: (mode, activeCharacter) => {
      if (mode === 'auto' && activeCharacter) {
        set({ themeId: writeDomTheme(getAutoThemeForCharacter(activeCharacter)), mode: 'auto' });
      } else {
        set({ mode });
      }
      return pref();
    },

    syncFromCharacter: (character) => {
      if (!character) {
        const nextFactionId = get().factionThemeMode === 'auto' ? writeDomFaction('neutral') : writeDomFaction(get().factionThemeId);
        const nextThemeId = get().mode === 'auto' ? writeDomTheme('base-simple') : writeDomTheme(get().themeId);
        set({ factionThemeId: nextFactionId, themeId: nextThemeId });
        return;
      }

      const p = character.themePreference;
      const targetFactionMode: FactionThemeMode = p?.factionThemeMode === 'manual' ? 'manual' : 'auto';
      const targetFaction =
        targetFactionMode === 'manual' && p?.factionThemeId ? p.factionThemeId : getAutoFactionFrameForCharacter(character);

      const hasValidManualTheme = p?.mode === 'manual' && Boolean(p?.themeId) && isRegisteredSheetThemeId(p.themeId);
      const targetMode: ThemeMode = hasValidManualTheme ? 'manual' : 'auto';
      const targetTheme = hasValidManualTheme ? p!.themeId : getAutoThemeForCharacter(character);

      set({
        factionThemeId: writeDomFaction(targetFaction),
        factionThemeMode: targetFactionMode,
        themeId: writeDomTheme(targetTheme),
        mode: targetMode,
      });
    },
  };
});

// Follow OS changes while the preference is "system".
if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const onChange = () => {
    const { colorMode, resolvedMode } = useThemeStore.getState();
    if (colorMode !== 'system') return;
    const next = resolveColorMode('system');
    if (next !== resolvedMode) {
      writeDomMode(next);
      useThemeStore.setState({ resolvedMode: next });
    }
  };
  if (typeof mq.addEventListener === 'function') mq.addEventListener('change', onChange);
}
