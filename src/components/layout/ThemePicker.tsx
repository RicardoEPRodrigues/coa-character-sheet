import { useCallback, useRef, useState } from 'react';
import { Check, Monitor, Moon, Palette, Sun } from 'lucide-react';
import type { ColorModePreference, FactionId } from '../../types/index.js';
import {
  FACTION_FRAME_REGISTRY,
  getAutoFactionFrameForCharacter,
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
  return <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">{children}</div>;
}

/** Icon-only theme button: colour mode (app-wide), faction palette and race nameplate (per hero). */
export function ThemePicker() {
  const [open, setOpen] = useState(false);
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

  const chip = (selected: boolean) =>
    `flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
      selected ? 'border-accent bg-accent-soft text-ink' : 'border-border-subtle text-ink-secondary hover:bg-elevated hover:text-ink'
    }`;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="icon-btn"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Theme"
        title="Theme"
      >
        <Palette className="h-4 w-4" />
      </button>

      {open && (
        <div
          data-hoa-popover="true"
          role="dialog"
          aria-label="Theme settings"
          className="absolute right-0 top-full z-50 mt-2 w-80 space-y-4 rounded-lg border border-border-subtle bg-surface p-4 text-ink"
        >
          <div>
            <SectionLabel>Appearance</SectionLabel>
            <div className="grid grid-cols-3 gap-1 rounded-md border border-border-subtle bg-elevated p-1">
              {MODE_OPTIONS.map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={colorMode === id}
                  onClick={() => setColorMode(id)}
                  className={`flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-semibold transition ${
                    colorMode === id ? 'bg-surface text-ink shadow-sm' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
            {colorMode === 'system' && (
              <p className="mt-1 text-[11px] text-ink-muted">Following your system: {resolvedMode}.</p>
            )}
          </div>

          <div>
            <SectionLabel>Faction theme</SectionLabel>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                className={chip(factionThemeMode === 'auto')}
                aria-pressed={factionThemeMode === 'auto'}
                onClick={() => void updatePref({ factionThemeMode: 'auto' })}
              >
                <span data-faction={autoFaction} data-mode={resolvedMode} className="h-4 w-4 rounded-full border border-border bg-accent" />
                Auto
                <span className="ml-auto text-[10px] capitalize text-ink-muted">{autoFaction}</span>
              </button>
              {FACTION_FRAME_REGISTRY.map((f) => {
                const selected = factionThemeMode === 'manual' && factionThemeId === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    className={chip(selected)}
                    aria-pressed={selected}
                    onClick={() => void updatePref({ factionThemeMode: 'manual', factionThemeId: f.id })}
                  >
                    <span data-faction={f.id} data-mode={resolvedMode} className="h-4 w-4 rounded-full border border-border bg-accent" />
                    {f.name}
                    {selected && <Check className="ml-auto h-3.5 w-3.5 text-accent-text" />}
                  </button>
                );
              })}
            </div>
          </div>

          {activeCharacter && (
            <div>
              <SectionLabel>Nameplate colours</SectionLabel>
              <button
                type="button"
                className={`${chip(themeMode === 'auto')} mb-1.5 w-full`}
                aria-pressed={themeMode === 'auto'}
                onClick={() => void updatePref({ mode: 'auto' })}
              >
                <span data-theme={autoTheme} className="h-4 w-4 rounded-sm border-y-2 border-race-trim bg-race-banner" />
                Auto · {getThemeMeta(autoTheme).name}
              </button>
              <div className="grid max-h-44 grid-cols-6 gap-1.5 overflow-y-auto pr-1">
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
                      className={`relative flex h-9 items-center justify-center rounded border-y-2 border-race-trim bg-race-banner ${
                        selected ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''
                      }`}
                    >
                      <span className="nameplate-gem" />
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[11px] text-ink-muted">Race colours only decorate the hero's nameplate.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
