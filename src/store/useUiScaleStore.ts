import { create } from 'zustand';

export const UI_SCALE_STEPS = [85, 95, 100, 110, 120, 130] as const;
export type UiScalePercent = (typeof UI_SCALE_STEPS)[number];

const STORAGE_KEY = 'hoa-sheet-ui-scale';

function isValidScale(value: number): value is UiScalePercent {
  return (UI_SCALE_STEPS as readonly number[]).includes(value);
}

function readStoredScale(): UiScalePercent {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return 100;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return 100;
    const parsed = Number(raw);
    return isValidScale(parsed) ? parsed : 100;
  } catch {
    return 100;
  }
}

function writeStoredScale(scale: UiScalePercent): void {
  if (typeof window === 'undefined' || typeof window.localStorage === 'undefined') {
    return;
  }
  try {
    window.localStorage.setItem(STORAGE_KEY, String(scale));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

interface UiScaleStoreState {
  scale: UiScalePercent;
  setScale: (next: UiScalePercent) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetScale: () => void;
}

export const useUiScaleStore = create<UiScaleStoreState>((set, get) => ({
  scale: readStoredScale(),

  setScale: (next) => {
    const valid = isValidScale(next) ? next : 100;
    writeStoredScale(valid);
    set({ scale: valid });
  },

  zoomIn: () => {
    const current = get().scale;
    const idx = UI_SCALE_STEPS.indexOf(current);
    const next = idx >= 0 && idx < UI_SCALE_STEPS.length - 1 ? UI_SCALE_STEPS[idx + 1] : current;
    if (next !== current) {
      writeStoredScale(next);
      set({ scale: next });
    }
  },

  zoomOut: () => {
    const current = get().scale;
    const idx = UI_SCALE_STEPS.indexOf(current);
    const next = idx > 0 ? UI_SCALE_STEPS[idx - 1] : current;
    if (next !== current) {
      writeStoredScale(next);
      set({ scale: next });
    }
  },

  resetScale: () => {
    writeStoredScale(100);
    set({ scale: 100 });
  },

}));
