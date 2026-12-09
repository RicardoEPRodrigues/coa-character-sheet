import { useCallback, useRef, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import type { ColorModePreference, FactionId } from '../../types/index.js';
import {
  getAutoFactionFrameForCharacter,
  getFactionFrameMeta,
  getAutoThemeForCharacter,
  getThemeMeta,
  THEME_REGISTRY,
  THEME_VARIANT_REGISTRY,
} from '../../themes/themeRegistry.js';
import { useThemeStore } from '../../store/useThemeStore.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { useDismiss } from '../shared/useDismiss.js';

const MODE_OPTIONS: { id: ColorModePreference; label: string; Icon: typeof Sun }[] = [
  { id: 'light', label: 'Light', Icon: Sun },
  { id: 'dark', label: 'Dark', Icon: Moon },
  { id: 'system', label: 'System', Icon: Monitor },
];

function SectionLabel({ children }: { children: React.ReactNode }) {
  return <div className="mb-2 font-display text-[11px] font-bold uppercase tracking-[0.15em] text-text-muted">{children}</div>;
}

const FACTION_SUBTITLES: Record<FactionId, string> = {
  neutral: 'Stone & bronze',
  alliance: 'Navy & gold',
  horde: 'Crimson & iron',
};

/** Icon-only theme button: colour mode (app-wide), faction palette and race nameplate (per hero). */
export function ThemePicker() {
  const [open, setOpen] = useState(false);
  const [showRaces, setShowRaces] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(containerRef, open, close);

  const colorMode = useThemeStore((s) => s.colorMode);
  const resolvedMode = useThemeStore((s) => s.resolvedMode);
  const setColorMode = useThemeStore((s) => s.setColorMode);
  const factionThemeId = useThemeStore((s) => s.factionThemeId);
  const factionThemeMode = useThemeStore((s) => s.factionThemeMode);
  const themeId = useThemeStore((s) => s.themeId);
  const themeMode = useThemeStore((s) => s.mode);
  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const updatePref = useProfileStore((s) => s.updateActiveThemePreference);

  const autoFaction: FactionId = activeCharacter ? getAutoFactionFrameForCharacter(activeCharacter) : 'neutral';
  const autoTheme = activeCharacter ? getAutoThemeForCharacter(activeCharacter) : 'base-simple';
  const nameplateOptions = [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY];
  const raceAccentsOn = !(themeMode === 'manual' && themeId === 'base-simple');
  const ModeIcon = resolvedMode === 'dark' ? Moon : Sun;
  const factionOrder: FactionId[] = ['neutral', 'alliance', 'horde'];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="topbar-icon-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Theme"
        title="Theme"
      >
        <ModeIcon className="h-4 w-4" />
      </button>

      {open && (
        <div
          data-hoa-popover="true"
          role="dialog"
          aria-label="Theme settings"
          className="topbar-menu w-[300px] space-y-4 p-4"
        >
          <div>
            <SectionLabel>Appearance</SectionLabel>
            <div className="seg">
              {MODE_OPTIONS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={colorMode === id}
                  onClick={() => setColorMode(id)}
                  className="seg-item flex flex-1 items-center justify-center gap-1.5"
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-[11px] text-text-muted">
              System follows your device&apos;s light/dark setting
              {colorMode === 'system' ? ` (now ${resolvedMode})` : ''}.
            </p>
          </div>

          <div>
            <SectionLabel>Faction</SectionLabel>
            <div className="space-y-1.5">
              {factionOrder.map((id) => {
                const f = getFactionFrameMeta(id);
                const isAuto = factionThemeMode === 'auto' && autoFaction === id;
                const selected = (factionThemeMode === 'manual' && factionThemeId === id) || isAuto;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => void updatePref({ factionThemeMode: 'manual', factionThemeId: id })}
                    className={`flex w-full items-center gap-3 rounded-md border px-2.5 py-2 text-left transition ${
                      selected ? 'border-accent bg-accent-soft' : 'border-border hover:bg-surface-2'
                    }`}
                  >
                    <span
                      data-faction={id}
                      data-mode={resolvedMode}
                      className="relative h-6 w-6 shrink-0 overflow-hidden rounded-full border border-border-strong bg-bg"
                    >
                      <span className="absolute inset-y-0 right-0 w-1/2 bg-accent" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-text">{f.name}</span>
                      <span className="block text-[11px] text-text-muted">
                        {FACTION_SUBTITLES[id]}
                        {isAuto ? ' · auto' : ''}
                      </span>
                    </span>
                    {selected && <Check className="h-4 w-4 text-accent-text" />}
                  </button>
                );
              })}
              {activeCharacter && factionThemeMode === 'manual' && (
                <button
                  type="button"
                  onClick={() => void updatePref({ factionThemeMode: 'auto' })}
                  className="text-[11px] font-medium text-accent-text hover:underline"
                >
                  Follow hero&apos;s faction ({autoFaction})
                </button>
              )}
            </div>
          </div>

          {activeCharacter && (
            <div className="border-t border-border pt-3">
              <div className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <div className="text-[13px] font-semibold text-text">Race accents</div>
                  <div className="text-[11px] text-text-muted">
                    {raceAccentsOn
                      ? `Nameplate colors follow ${getThemeMeta(themeMode === 'auto' ? autoTheme : themeId).name}`
                      : 'Nameplate uses base colors'}
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={raceAccentsOn}
                  aria-label="Race accents"
                  className="switch"
                  onClick={() =>
                    void updatePref(raceAccentsOn ? { themeId: 'base-simple', mode: 'manual' } : { mode: 'auto' })
                  }
                />
              </div>
              {raceAccentsOn && (
                <button
                  type="button"
                  onClick={() => setShowRaces((v) => !v)}
                  className="mt-2 text-[11px] font-medium text-accent-text hover:underline"
                  aria-expanded={showRaces}
                >
                  {showRaces ? 'Hide race colors' : 'Choose race colors…'}
                </button>
              )}
              {raceAccentsOn && showRaces && (
                <div className="mt-2">
                  <button
                    type="button"
                    className={`mb-1.5 flex w-full items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                      themeMode === 'auto' ? 'border-accent bg-accent-soft text-text' : 'border-border text-text-muted hover:bg-surface-2'
                    }`}
                    aria-pressed={themeMode === 'auto'}
                    onClick={() => void updatePref({ mode: 'auto' })}
                  >
                    <span data-theme={autoTheme} className="h-4 w-4 rounded-sm border-y-2 border-race-trim bg-race-banner" />
                    Auto · {getThemeMeta(autoTheme).name}
                  </button>
                  <div className="grid max-h-40 grid-cols-6 gap-1.5 overflow-y-auto pr-1">
                    {nameplateOptions.map((t) => {
                      const selected = themeMode === 'manual' && themeId === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          data-theme={t.id}
                          title={t.name}
                          aria-label={t.name}
                          aria-pressed={selected}
                          onClick={() => void updatePref({ themeId: t.id, mode: 'manual' })}
                          className={`relative flex h-8 items-center justify-center rounded border-y-2 border-race-trim bg-race-banner ${
                            selected ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''
                          }`}
                        >
                          <span className="nameplate-gem" />
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
