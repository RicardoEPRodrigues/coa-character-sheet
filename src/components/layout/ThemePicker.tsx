import { useEffect, useRef, useState } from 'react';
import { Ban, ChevronDown, Lock, Palette, Shield, Sparkles, Wand2 } from 'lucide-react';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import {
  CLASS_ACCENT_REGISTRY,
  FACTION_FRAME_REGISTRY,
  getAutoClassAccentForCharacter,
  getAutoFactionFrameForCharacter,
  getAutoThemeForCharacter,
  getClassAccentMeta,
  getFactionFrameMeta,
  getParentThemeId,
  getThemeMeta,
  getVariantsForParentTheme,
  THEME_REGISTRY,
  type ThemeMeta,
} from '../../themes/themeRegistry.js';
import { useThemeStore } from '../../store/useThemeStore.js';
import { useProfileStore } from '../../store/useProfileStore.js';

export function ThemePicker() {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const factionThemeId = useThemeStore((s) => s.factionThemeId);
  const factionThemeMode = useThemeStore((s) => s.factionThemeMode);
  const themeId = useThemeStore((s) => s.themeId);
  const mode = useThemeStore((s) => s.mode);
  const classAccentId = useThemeStore((s) => s.classAccentId);
  const classAccentMode = useThemeStore((s) => s.classAccentMode);
  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const updatePref = useProfileStore((s) => s.updateActiveThemePreference);
  const setView = useProfileStore((s) => s.setView);

  const currentFaction = getFactionFrameMeta(factionThemeId);
  const current = getThemeMeta(themeId);
  const activeParentId = getParentThemeId(themeId);
  const parentMeta = getThemeMeta(activeParentId);
  const activeVariants = getVariantsForParentTheme(activeParentId);
  const currentClassAccent = classAccentId !== 'none' ? getClassAccentMeta(classAccentId) : null;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (open && e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const handleSelectTheme = (theme: ThemeMeta) => {
    void updatePref({ themeId: theme.id, mode: 'manual' });
  };

  const baseThemes = THEME_REGISTRY.filter((t) => t.group === 'base');
  const raceThemes = THEME_REGISTRY.filter((t) => t.group === 'race');

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="wow-btn-dark-gold flex items-center gap-1.5 rounded border border-chrome-border bg-chrome-elevated px-2.5 py-1 text-[13px] font-medium text-chrome-ink transition hover:border-faction-trim"
        title={`Frame: ${currentFaction.name} | Sheet: ${current.name}${currentClassAccent ? ` | Class: ${currentClassAccent.name}` : ''}`}
      >
        <span
          data-faction={factionThemeId}
          className="h-2.5 w-2.5 shrink-0 rounded-sm border border-chrome-border bg-faction-trim"
          title={`Faction Frame: ${currentFaction.name}`}
        />
        <CrestImage relPath={current.crestPath} fallbackKey={current.fallbackKey} alt={current.name} className="h-4 w-4 object-contain" />
        <span className="hidden lg:inline">Theme: {current.shortLabel ?? current.name}</span>
        {currentClassAccent && (
          <span
            data-class-accent={currentClassAccent.id}
            className="h-2.5 w-2.5 shrink-0 rounded-full border border-chrome-border bg-class-vibrant"
            title={`Class Accent: ${currentClassAccent.name}`}
          />
        )}
        <span className="inline-flex items-center gap-1 rounded bg-chrome px-1.5 py-0.5 text-xs font-semibold text-chrome-ink">
          {mode === 'auto' ? <Sparkles className="h-2.5 w-2.5 text-faction-trim" /> : <Lock className="h-2.5 w-2.5 text-faction-trim" />}
          {mode === 'auto' ? 'Auto' : 'Lock'}
        </span>
        <ChevronDown className="h-3.5 w-3.5 text-chrome-muted" />
      </button>

      {open && (
        <div
          data-hoa-popover="true"
          className="absolute right-0 z-50 mt-2 w-88 rounded-lg border border-faction-trim/70 bg-chrome p-4 text-chrome-ink shadow-2xl"
        >
          {/* Row 1: Layer 1 Faction Frame (Tabletop & Chrome) */}
          <div className="mb-2.5 border-b border-chrome-border pb-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-chrome-ink">
                <Shield className="h-3.5 w-3.5 text-faction-secondary" />
                <span>Row 1 · Faction Frame</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    void updatePref({
                      factionThemeMode: 'auto',
                      factionThemeId: activeCharacter ? getAutoFactionFrameForCharacter(activeCharacter) : 'neutral',
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                    factionThemeMode === 'auto'
                      ? 'border-faction-trim bg-faction-trim text-faction-on-trim'
                      : 'border-chrome-border bg-chrome-elevated text-chrome-muted hover:text-chrome-ink'
                  }`}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  <span>Auto</span>
                </button>
                <button
                  type="button"
                  onClick={() => void updatePref({ factionThemeMode: 'manual', factionThemeId })}
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                    factionThemeMode === 'manual'
                      ? 'border-faction-trim bg-faction-trim text-faction-on-trim'
                      : 'border-chrome-border bg-chrome-elevated text-chrome-muted hover:text-chrome-ink'
                  }`}
                >
                  <Lock className="h-2.5 w-2.5" />
                  <span>Manual</span>
                </button>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1">
              {FACTION_FRAME_REGISTRY.map((frame) => {
                const isSelected = factionThemeMode === 'manual' && factionThemeId === frame.id;
                const isAutoActive = factionThemeMode === 'auto' && factionThemeId === frame.id;
                return (
                  <button
                    key={frame.id}
                    type="button"
                    data-faction={frame.id}
                    onClick={() => void updatePref({ factionThemeMode: 'manual', factionThemeId: frame.id })}
                    className={`inline-flex items-center justify-center gap-1 rounded border px-1.5 py-1 text-[11px] font-semibold transition ${
                      isSelected
                        ? 'border-faction-trim bg-faction-trim text-faction-on-trim'
                        : isAutoActive
                          ? 'border-faction-trim/70 bg-chrome-elevated text-chrome-ink'
                          : 'border-chrome-border bg-chrome-elevated/60 text-chrome-muted hover:text-chrome-ink'
                    }`}
                  >
                    <span className="h-2 w-2 shrink-0 rounded-full border border-chrome-border bg-faction-trim" />
                    <span>{frame.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Row 2: Layer 2 Sheet Theme (17 heritage options + conditional Variant row) */}
          <div className="mb-2 flex items-center justify-between border-b border-chrome-border pb-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-chrome-ink">
              <Palette className="h-3.5 w-3.5 text-faction-secondary" />
              <span>Row 2 · Sheet Theme</span>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  void updatePref({
                    themeId: activeCharacter ? getAutoThemeForCharacter(activeCharacter) : 'base-simple',
                    mode: 'auto',
                  })
                }
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  mode === 'auto'
                    ? 'border-faction-trim bg-faction-trim text-faction-on-trim'
                    : 'border-chrome-border bg-chrome-elevated text-chrome-muted hover:text-chrome-ink'
                }`}
              >
                <Sparkles className="h-2.5 w-2.5" />
                <span>Auto</span>
              </button>
              <button
                type="button"
                onClick={() => void updatePref({ themeId, mode: 'manual' })}
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                  mode === 'manual'
                    ? 'border-faction-trim bg-faction-trim text-faction-on-trim'
                    : 'border-chrome-border bg-chrome-elevated text-chrome-muted hover:text-chrome-ink'
                }`}
              >
                <Lock className="h-2.5 w-2.5" />
                <span>Manual</span>
              </button>
            </div>
          </div>

          <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
            {[
              { label: 'Minimal', items: baseThemes },
              { label: 'Playable Races (16)', items: raceThemes },
            ].map((grp) => (
              <div key={grp.label}>
                <p className="mb-1 px-1 text-xs font-bold uppercase tracking-wider text-chrome-muted">
                  {grp.label}
                </p>
                <div className="space-y-0.5">
                  {grp.items.map((t) => {
                    const selected = t.id === activeParentId;
                    const activeVariantTag = selected && themeId !== activeParentId ? current.shortLabel : null;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => handleSelectTheme(t)}
                        className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-[13px] transition ${
                          selected
                            ? 'border border-faction-trim/75 bg-chrome-elevated font-semibold text-chrome-ink'
                            : 'border border-transparent text-chrome-muted hover:bg-chrome-elevated hover:text-chrome-ink'
                        }`}
                      >
                        <CrestImage relPath={t.crestPath} fallbackKey={t.fallbackKey} alt={t.name} className="h-5 w-5 shrink-0 object-contain" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="truncate">{t.name}</span>
                            {activeVariantTag && (
                              <span className="rounded bg-chrome px-1.5 py-0.5 text-xs font-bold uppercase text-chrome-ink">
                                {activeVariantTag}
                              </span>
                            )}
                          </div>
                          <div className="truncate text-xs opacity-80">{t.tagline}</div>
                        </div>
                        <div data-theme={t.id} className="flex shrink-0 items-center gap-0.5">
                          <span className="h-2.5 w-2.5 rounded-full border border-chrome-border bg-banner" />
                          <span className="h-2.5 w-2.5 rounded-full border border-chrome-border bg-ornament" />
                          {t.palette.hasJewel && (
                            <span className="h-2.5 w-2.5 rounded-full border border-chrome-border bg-jewel" />
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Conditional Variant Row (shown ONLY when active parent race has subrace/heritage variants) */}
          {activeVariants.length > 0 && (
            <div className="mt-2 border-t border-chrome-border pt-2">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-chrome-ink">
                  Variant ({parentMeta.name})
                </span>
                <span className="text-[10px] text-chrome-muted">
                  {activeVariants.length + 1} styles
                </span>
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  data-theme={parentMeta.id}
                  onClick={() => handleSelectTheme(parentMeta)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition ${
                    themeId === parentMeta.id
                      ? 'border-faction-trim bg-chrome-elevated text-chrome-ink'
                      : 'border-chrome-border text-chrome-muted hover:text-chrome-ink'
                  }`}
                >
                  <span className="h-2 w-2 rounded-full border border-chrome-border bg-banner" />
                  <span>{parentMeta.name}</span>
                </button>
                {activeVariants.map((v) => {
                  const selected = themeId === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      data-theme={v.id}
                      onClick={() => handleSelectTheme(v)}
                      className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] font-semibold transition ${
                        selected
                          ? 'border-faction-trim bg-chrome-elevated text-chrome-ink'
                          : 'border-chrome-border text-chrome-muted hover:text-chrome-ink'
                      }`}
                    >
                      <span className="h-2 w-2 rounded-full border border-chrome-border bg-banner" />
                      <span className="h-2 w-2 rounded-full border border-chrome-border bg-jewel" />
                      <span>{v.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Row 3: Layer 3 Independent Class Accent */}
          <div className="mt-2.5 border-t border-chrome-border pt-2">
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-chrome-ink">
                <Wand2 className="h-3.5 w-3.5 text-class-vibrant" />
                <span>Row 3 · Class Accent</span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    void updatePref({
                      classAccentMode: 'auto',
                      classAccentId: activeCharacter ? getAutoClassAccentForCharacter(activeCharacter) : 'none',
                    })
                  }
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                    classAccentMode === 'auto'
                      ? 'border-class-vibrant bg-chrome-elevated text-chrome-ink'
                      : 'border-chrome-border text-chrome-muted hover:text-chrome-ink'
                  }`}
                >
                  <Sparkles className="h-2.5 w-2.5" />
                  <span>Auto</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nextId =
                      classAccentId !== 'none'
                        ? classAccentId
                        : activeCharacter
                          ? getAutoClassAccentForCharacter(activeCharacter)
                          : 'warrior';
                    void updatePref({ classAccentMode: 'manual', classAccentId: nextId });
                  }}
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                    classAccentMode === 'manual'
                      ? 'border-class-vibrant bg-chrome-elevated text-chrome-ink'
                      : 'border-chrome-border text-chrome-muted hover:text-chrome-ink'
                  }`}
                >
                  <Lock className="h-2.5 w-2.5" />
                  <span>Manual</span>
                </button>
                <button
                  type="button"
                  onClick={() => void updatePref({ classAccentMode: 'none', classAccentId: 'none' })}
                  className={`inline-flex items-center gap-0.5 rounded border px-1.5 py-0.5 text-[10px] font-semibold transition ${
                    classAccentMode === 'none'
                      ? 'border-faction-trim bg-chrome-elevated text-chrome-ink'
                      : 'border-chrome-border text-chrome-muted hover:text-chrome-ink'
                  }`}
                >
                  <Ban className="h-2.5 w-2.5" />
                  <span>Off</span>
                </button>
              </div>
            </div>

            <div className="grid max-h-32 grid-cols-2 gap-1 overflow-y-auto pr-0.5">
              {CLASS_ACCENT_REGISTRY.map((cls) => {
                const isSelected = classAccentMode !== 'none' && classAccentId === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    data-class-accent={cls.id}
                    onClick={() => void updatePref({ classAccentMode: 'manual', classAccentId: cls.id })}
                    className={`flex items-center gap-1.5 rounded border px-1.5 py-1 text-left text-xs transition ${
                      isSelected
                        ? 'border-class-vibrant bg-chrome-elevated font-bold text-chrome-ink'
                        : 'border-transparent text-chrome-muted hover:bg-chrome-elevated hover:text-chrome-ink'
                    }`}
                  >
                    <span className="h-2.5 w-2.5 shrink-0 rounded-full border border-chrome-border bg-class-vibrant" />
                    <CrestImage relPath={cls.crestPath} fallbackKey={cls.fallbackKey} alt={cls.name} className="h-3.5 w-3.5 shrink-0 object-contain" />
                    <span className="truncate">{cls.name}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mt-2 border-t border-chrome-border pt-2">
            <button
              type="button"
              onClick={() => {
                setView('gallery');
                setOpen(false);
              }}
              className="w-full rounded bg-chrome-elevated px-2 py-1.5 text-center text-xs font-semibold text-faction-secondary hover:opacity-90"
            >
              Open Theme Gallery (3 Factions × 17 Themes × 13 Classes)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
