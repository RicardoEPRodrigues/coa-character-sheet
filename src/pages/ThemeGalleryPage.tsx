import { useState } from 'react';
import { Ban, Check, Copy, Shield, Sparkles, Wand2 } from 'lucide-react';
import { CrestImage } from '../themes/FallbackEmblems.js';
import {
  CLASS_ACCENT_REGISTRY,
  FACTION_FRAME_REGISTRY,
  getAutoClassAccentForCharacter,
  getAutoFactionFrameForCharacter,
  getClassAccentMeta,
  getFactionFrameMeta,
  getThemeMeta,
  getVariantsForParentTheme,
  THEME_REGISTRY,
  type ThemeMeta,
} from '../themes/themeRegistry.js';
import { useThemeStore } from '../store/useThemeStore.js';
import { useProfileStore } from '../store/useProfileStore.js';

function ThemeSampleCard({
  theme,
  previewClassId,
  currentThemeId,
  onApplyThemeId,
}: {
  theme: ThemeMeta;
  previewClassId: string;
  currentThemeId: string;
  onApplyThemeId: (themeId: string) => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const variants = getVariantsForParentTheme(theme.id);
  const [selectedCardThemeId, setSelectedCardThemeId] = useState<string>(() =>
    variants.some((v) => v.id === currentThemeId) ? currentThemeId : theme.id
  );

  const displayTheme = getThemeMeta(selectedCardThemeId);
  const isCurrent = displayTheme.id === currentThemeId;
  const previewClass = previewClassId !== 'none' ? getClassAccentMeta(previewClassId) : null;

  const swatches: { key: string; label: string; hex: string; bgClass: string }[] = [
    { key: 'banner', label: 'Dominant', hex: displayTheme.palette.banner, bgClass: 'bg-banner' },
    { key: 'trim', label: 'Metal', hex: displayTheme.palette.trim, bgClass: 'bg-ornament' },
    ...(displayTheme.palette.hasJewel
      ? [{ key: 'jewel', label: 'Jewel', hex: displayTheme.palette.jewel, bgClass: 'bg-jewel' }]
      : []),
    { key: 'parchment', label: 'Paper', hex: displayTheme.palette.parchment, bgClass: 'bg-canvas' },
  ];

  const handleCopyHex = (key: string, hex: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(hex);
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1200);
  };

  return (
    <div
      data-theme={displayTheme.id}
      data-class-accent={previewClassId}
      className={`sheet-paper sheet-ornament flex flex-col justify-between overflow-hidden rounded-lg p-3 transition ${
        isCurrent ? 'ring-2 ring-ornament' : ''
      }`}
    >
      <div>
        {/* Layer 2: Race/Variant Triad Banner (strictly Heritage tokens) */}
        <div className="relative mb-2.5 flex items-center justify-between gap-2 overflow-hidden rounded border-2 border-ornament bg-banner px-2.5 py-2 text-banner-ink">
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded border border-ornament bg-chrome p-0.5">
              <CrestImage relPath={displayTheme.crestPath} fallbackKey={displayTheme.fallbackKey} alt={displayTheme.name} className="h-6 w-6 object-contain" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1">
                {displayTheme.palette.hasJewel && (
                  <span className="h-2 w-2 shrink-0 rounded-full bg-jewel ring-1 ring-ornament" />
                )}
                <h3 className="font-sheet-serif truncate text-xs font-bold uppercase tracking-wide">{displayTheme.name}</h3>
              </div>
              <p className="truncate text-[10px] opacity-85">{displayTheme.tagline}</p>
            </div>
          </div>
          <span className="shrink-0 rounded border border-ornament bg-chrome px-1.5 py-0.5 text-[9px] font-bold uppercase text-chrome-ink">
            {isCurrent ? 'Active' : displayTheme.parentThemeId ? 'variant' : displayTheme.group}
          </span>
        </div>

        {/* Mini Parchment Sheet Card showing Race Jewel Pips + Layer 3 Class Accent Powers */}
        <div className="sheet-card space-y-2 rounded border-t-[3px] border-t-class-vibrant p-2.5">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-sheet-serif font-bold uppercase text-ink">
              {previewClass ? previewClass.name : 'Vitality & Combat'}
            </span>
            <div className="flex items-center gap-1">
              {displayTheme.palette.hasJewel && (
                <span
                  title="Jewel Accent Pip (Inspiration / Attunement)"
                  className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-ornament bg-jewel-ink text-[8px] font-bold text-on-accent ring-1 ring-jewel"
                >
                  ★
                </span>
              )}
              <span className="rounded border border-class-vibrant bg-elevated px-1.5 py-0.5 font-bold text-class-ink">
                AC 17
              </span>
              <span className="rounded border border-border-subtle bg-inset px-1.5 py-0.5 text-ink-secondary">
                30 FT
              </span>
            </div>
          </div>

          <div>
            <div className="mb-0.5 flex justify-between text-[10px] text-ink-muted">
              <span>Hit Points</span>
              <span className="font-bold text-ink">38 / 45</span>
            </div>
            <div className="wow-bar-track h-2.5 w-full overflow-hidden rounded-full">
              <div className="wow-bar-fill h-full w-4/5 rounded-full bg-hp" />
            </div>
          </div>

          <div>
            <div className="mb-0.5 flex justify-between text-[10px] text-ink-muted">
              <span className="font-semibold text-class-ink">
                {previewClass ? `${previewClass.name} Energy` : 'Focus / Faith Pool'}
              </span>
              <span className="font-bold text-ink">4 / 5</span>
            </div>
            <div className="wow-bar-track h-2.5 w-full overflow-hidden rounded-full">
              <div className="wow-bar-fill h-full w-4/5 rounded-full bg-resource" />
            </div>
          </div>

          {/* Clickable Heritage Triad / Duo Swatches */}
          <div className="border-t border-border-subtle pt-1.5">
            <div className={`grid gap-1 text-center ${displayTheme.palette.hasJewel ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {swatches.map((sw) => (
                <button
                  key={sw.key}
                  type="button"
                  onClick={() => handleCopyHex(sw.key, sw.hex)}
                  title={`Click to copy ${sw.label}: ${sw.hex}`}
                  className="group flex flex-col items-center rounded p-0.5 hover:bg-elevated"
                >
                  <span className={`h-4 w-full rounded border border-border-strong ${sw.bgClass}`} />
                  <span className="mt-0.5 text-[8px] font-bold uppercase text-ink-muted">{sw.label}</span>
                  <span className="inline-flex items-center gap-0.5 font-mono text-[8px] text-ink">
                    {copiedKey === sw.key ? (
                      <Copy className="h-2.5 w-2.5 text-success" />
                    ) : (
                      sw.hex
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Card Footer: In-Card Variant Preview Pills (when available) + Explicit Apply Button */}
      <div className="mt-2.5 space-y-2">
        {variants.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              data-theme={theme.id}
              onClick={() => setSelectedCardThemeId(theme.id)}
              className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold transition ${
                selectedCardThemeId === theme.id
                  ? 'border-border-strong bg-accent text-on-accent'
                  : 'border-border-subtle bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              <span className="h-2 w-2 rounded-full border border-border-strong bg-banner" />
              <span>{theme.name}</span>
            </button>
            {variants.map((v) => (
              <button
                key={v.id}
                type="button"
                data-theme={v.id}
                onClick={() => setSelectedCardThemeId(v.id)}
                className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[10px] font-bold transition ${
                  selectedCardThemeId === v.id
                    ? 'border-border-strong bg-accent text-on-accent'
                    : 'border-border-subtle bg-surface text-ink-secondary hover:text-ink'
                }`}
              >
                <span className="h-2 w-2 rounded-full border border-border-strong bg-banner" />
                <span>{v.shortLabel}</span>
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={() => onApplyThemeId(displayTheme.id)}
          className={`inline-flex w-full items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold transition ${
            isCurrent
              ? 'border-2 border-ornament bg-banner text-banner-ink'
              : 'wow-btn-primary bg-accent text-on-accent hover:opacity-90'
          }`}
        >
          {isCurrent ? <Check className="h-3.5 w-3.5" /> : <Sparkles className="h-3.5 w-3.5" />}
          <span>{isCurrent ? `Active (${displayTheme.shortLabel ?? displayTheme.name})` : `Apply ${displayTheme.shortLabel ?? displayTheme.name}`}</span>
        </button>
      </div>
    </div>
  );
}

export function ThemeGallery() {
  const currentFactionId = useThemeStore((s) => s.factionThemeId);
  const currentFactionMode = useThemeStore((s) => s.factionThemeMode);
  const currentThemeId = useThemeStore((s) => s.themeId);
  const currentClassAccentId = useThemeStore((s) => s.classAccentId);
  const currentClassAccentMode = useThemeStore((s) => s.classAccentMode);
  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const updatePref = useProfileStore((s) => s.updateActiveThemePreference);

  const [previewFactionId, setPreviewFactionId] = useState(currentFactionId);
  const [previewClassId, setPreviewClassId] = useState<string>(currentClassAccentId || 'none');
  const [copiedFactionKey, setCopiedFactionKey] = useState<string | null>(null);

  const baseThemes = THEME_REGISTRY.filter((t) => t.group === 'base');
  const raceThemes = THEME_REGISTRY.filter((t) => t.group === 'race');

  const previewFactionMeta = getFactionFrameMeta(previewFactionId);
  const previewMeta = previewClassId !== 'none' ? getClassAccentMeta(previewClassId) : null;

  const factionSwatches = [
    { key: 'desk', label: 'Desk', hex: previewFactionMeta.palette.desk, bgClass: 'bg-desk' },
    { key: 'chrome', label: 'Chrome', hex: previewFactionMeta.palette.chrome, bgClass: 'bg-chrome' },
    { key: 'trim', label: 'Trim', hex: previewFactionMeta.palette.trim, bgClass: 'bg-faction-trim' },
    { key: 'secondary', label: 'Secondary', hex: previewFactionMeta.palette.secondary, bgClass: 'bg-faction-secondary' },
  ];

  const handleCopyFactionHex = (key: string, hex: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(hex);
    }
    setCopiedFactionKey(key);
    setTimeout(() => setCopiedFactionKey(null), 1200);
  };

  return (
    <div data-faction={previewFactionId} className="desk-vignette min-h-full bg-desk transition-colors">
      <div className="mx-auto max-w-7xl space-y-6 p-6">
        {/* Header + 3-Layer Interactive Faction & Class Live Preview Strips */}
        <div className="sheet-paper modal-faction-frame space-y-4 rounded-xl p-6 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-sheet-serif text-xl font-bold uppercase tracking-wide text-ink">
                Unified 3-Layer Warcraft Theme Gallery (3 Frames × 17 Themes × 13 Classes)
              </h2>
              <p className="mt-1 text-xs text-ink-secondary">
                Preview Layer 1 (<code className="rounded bg-inset px-1 py-0.5">data-faction</code> desk &amp; chrome), Layer 2 (17 <code className="rounded bg-inset px-1 py-0.5">data-theme</code> sheets + in-card subrace variants), and Layer 3 (13 <code className="rounded bg-inset px-1 py-0.5">data-class-accent</code> overlays) simultaneously. Click any hex swatch to copy it.
              </p>
            </div>
          </div>

          {/* Toggle Strip 1: Layer 1 Faction Frame Preview (Alliance / Horde / Neutral) */}
          <div className="rounded-lg border border-faction-trim/60 bg-chrome p-3 text-chrome-ink">
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-faction-secondary">
                <Shield className="h-3.5 w-3.5 text-faction-trim" />
                <span>Layer 1: Faction Frame Preview — Outer Desk &amp; Top Chrome</span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const autoFaction = activeCharacter ? getAutoFactionFrameForCharacter(activeCharacter) : 'neutral';
                    setPreviewFactionId(autoFaction);
                    void updatePref({ factionThemeMode: 'auto', factionThemeId: autoFaction });
                  }}
                  className={`rounded border px-2 py-1 text-[11px] font-bold transition ${
                    currentFactionMode === 'auto'
                      ? 'border-faction-trim bg-faction-trim text-faction-on-trim'
                      : 'border-chrome-border bg-chrome-elevated text-chrome-ink hover:border-faction-trim'
                  }`}
                >
                  Auto-Sync Hero Faction
                </button>
                <button
                  type="button"
                  onClick={() => void updatePref({ factionThemeMode: 'manual', factionThemeId: previewFactionId })}
                  className="rounded border border-faction-trim/80 bg-chrome-elevated px-2.5 py-1 text-[11px] font-bold text-faction-secondary transition hover:bg-chrome"
                >
                  Apply Frame ({previewFactionMeta.name})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {FACTION_FRAME_REGISTRY.map((frame) => {
                  const selected = previewFactionId === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      data-faction={frame.id}
                      onClick={() => setPreviewFactionId(frame.id)}
                      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-bold transition ${
                        selected
                          ? 'border-faction-trim bg-faction-trim text-faction-on-trim shadow-sm'
                          : 'border-chrome-border bg-chrome-elevated text-chrome-ink hover:border-faction-trim'
                      }`}
                    >
                      <span className="h-2.5 w-2.5 rounded-full border border-chrome-border bg-desk" />
                      <CrestImage relPath={frame.crestPath} fallbackKey={frame.fallbackKey} alt={frame.name} className="h-4 w-4 object-contain" />
                      <span>{frame.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Mini Chrome Preview Bar + Desk/Chrome/Trim Swatches */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="hidden items-center gap-1 rounded border border-chrome-border bg-chrome-elevated px-2 py-1 sm:flex">
                  <span className="rounded bg-faction-trim px-2 py-0.5 text-[10px] font-bold text-faction-on-trim">PAGE 1: CORE</span>
                  <span className="px-1.5 py-0.5 text-[10px] font-semibold text-chrome-muted">PAGE 2: GEAR</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {factionSwatches.map((sw) => (
                    <button
                      key={sw.key}
                      type="button"
                      onClick={() => handleCopyFactionHex(sw.key, sw.hex)}
                      title={`Copy ${sw.label}: ${sw.hex}`}
                      className="flex items-center gap-1 rounded border border-chrome-border bg-chrome-elevated px-1.5 py-0.5 text-[10px] text-chrome-ink hover:border-faction-trim"
                    >
                      <span className={`h-2.5 w-2.5 rounded-sm border border-chrome-border ${sw.bgClass}`} />
                      <span className="font-mono">{copiedFactionKey === sw.key ? 'Copied' : sw.hex}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Toggle Strip 2: Layer 3 Class Accent Preview (Off + 13 Classes) */}
          <div className="rounded-lg border border-border-subtle bg-surface p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink">
                <Wand2 className="h-3.5 w-3.5 text-accent" />
                <span>Layer 3: Class Accent Preview (13) — Live Overlay Across All 17 Cards</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const autoId = activeCharacter ? getAutoClassAccentForCharacter(activeCharacter) : 'none';
                    setPreviewClassId(autoId);
                    void updatePref({ classAccentMode: 'auto', classAccentId: autoId });
                  }}
                  className={`rounded border px-2.5 py-1 text-xs font-bold transition ${
                    currentClassAccentMode === 'auto'
                      ? 'border-border-strong bg-accent text-on-accent'
                      : 'border-border-subtle bg-surface text-ink hover:bg-elevated'
                  }`}
                >
                  Auto-Sync Hero Class
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void updatePref(
                      previewClassId === 'none'
                        ? { classAccentMode: 'none', classAccentId: 'none' }
                        : { classAccentMode: 'manual', classAccentId: previewClassId }
                    )
                  }
                  className="rounded border border-border-strong bg-elevated px-2.5 py-1 text-xs font-bold text-ink hover:bg-inset"
                >
                  Apply Previewed Class ({previewMeta ? previewMeta.name : 'Off'})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setPreviewClassId('none')}
                className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs font-bold transition ${
                  previewClassId === 'none'
                    ? 'border-border-strong bg-accent text-on-accent'
                    : 'border-border-subtle bg-canvas text-ink-secondary hover:text-ink'
                }`}
              >
                <Ban className="h-3 w-3" /> Off (Race Only)
              </button>
              {CLASS_ACCENT_REGISTRY.map((cls) => {
                const selected = previewClassId === cls.id;
                return (
                  <button
                    key={cls.id}
                    type="button"
                    data-class-accent={cls.id}
                    onClick={() => setPreviewClassId(cls.id)}
                    className={`inline-flex items-center gap-1.5 rounded border px-2 py-1 text-xs font-bold transition ${
                      selected
                        ? 'border-2 border-class-vibrant bg-elevated text-class-ink shadow-sm'
                        : 'border-border-subtle bg-canvas text-ink-secondary hover:text-ink'
                    }`}
                  >
                    <span className="h-2.5 w-2.5 rounded-full border border-border-strong bg-class-vibrant" />
                    <CrestImage relPath={cls.crestPath} fallbackKey={cls.fallbackKey} alt={cls.name} className="h-4 w-4 object-contain" />
                    <span>{cls.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-faction-secondary">
            Base Sheet Theme (1)
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {baseThemes.map((t) => (
              <ThemeSampleCard
                key={t.id}
                theme={t}
                previewClassId={previewClassId}
                currentThemeId={currentThemeId}
                onApplyThemeId={(chosenId) => void updatePref({ themeId: chosenId, mode: 'manual' })}
              />
            ))}
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-faction-secondary">
            Playable Race Sheet Themes (16)
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {raceThemes.map((t) => (
              <ThemeSampleCard
                key={t.id}
                theme={t}
                previewClassId={previewClassId}
                currentThemeId={currentThemeId}
                onApplyThemeId={(chosenId) => void updatePref({ themeId: chosenId, mode: 'manual' })}
              />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
