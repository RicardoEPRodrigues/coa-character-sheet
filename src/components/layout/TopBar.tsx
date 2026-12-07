import { useEffect, useRef, useState } from 'react';
import {
  Archive,
  ArrowUpCircle,
  ChevronDown,
  Copy,
  Download,
  FolderUp,
  Plus,
  Printer,
  ScrollText,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { FACTION_CREST_PATHS, getClassCrestRelPath, getRaceCrestRelPath } from '../../themes/assetResolver.js';
import { getFactionFrameMeta } from '../../themes/themeRegistry.js';
import { useProfileStore, type SheetPage } from '../../store/useProfileStore.js';
import { useThemeStore } from '../../store/useThemeStore.js';
import { useInspectorStore } from '../../store/useInspectorStore.js';
import { UI_SCALE_STEPS, useUiScaleStore } from '../../store/useUiScaleStore.js';
import { ThemePicker } from './ThemePicker.js';

export function TopBar({ onOpenCreate }: { onOpenCreate: () => void }) {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);
  const toolsRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const activeView = useProfileStore((s) => s.activeView);
  const sheetPage = useProfileStore((s) => s.sheetPage);
  const setView = useProfileStore((s) => s.setView);
  const setSheetPage = useProfileStore((s) => s.setSheetPage);
  const selectProfile = useProfileStore((s) => s.selectProfile);
  const duplicateProfile = useProfileStore((s) => s.duplicateProfile);
  const exportProfile = useProfileStore((s) => s.exportProfile);
  const importProfile = useProfileStore((s) => s.importProfile);
  const exportFullBackup = useProfileStore((s) => s.exportFullBackup);
  const restoreFullBackup = useProfileStore((s) => s.restoreFullBackup);
  const openCompendium = useInspectorStore((s) => s.openCompendium);
  const openLevelUp = useInspectorStore((s) => s.openLevelUp);
  const factionThemeId = useThemeStore((s) => s.factionThemeId);
  const factionThemeMode = useThemeStore((s) => s.factionThemeMode);
  const factionMeta = getFactionFrameMeta(factionThemeId);
  const uiScale = useUiScaleStore((s) => s.scale);
  const surfaceMode = useUiScaleStore((s) => s.surfaceMode);
  const setSurfaceMode = useUiScaleStore((s) => s.setSurfaceMode);
  const zoomIn = useUiScaleStore((s) => s.zoomIn);
  const zoomOut = useUiScaleStore((s) => s.zoomOut);
  const resetScale = useUiScaleStore((s) => s.resetScale);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node;
      if (switcherRef.current && !switcherRef.current.contains(target)) {
        setSwitcherOpen(false);
      }
      if (toolsRef.current && !toolsRef.current.contains(target)) {
        setToolsOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if ((switcherOpen || toolsOpen) && e.key === 'Escape') {
        e.preventDefault();
        setSwitcherOpen(false);
        setToolsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [switcherOpen, toolsOpen]);

  const totalLevel = activeCharacter
    ? Math.max(1, activeCharacter.classes.reduce((s, c) => s + c.level, 0))
    : 1;

  const activeCrest = activeCharacter
    ? getRaceCrestRelPath(activeCharacter.raceId, activeCharacter.subraceId, activeCharacter.specialHeritageId)
    : FACTION_CREST_PATHS.alliance;

  const pageTabs: { id: SheetPage; prefix?: string; shortLabel: string }[] = [
    { id: 'core', prefix: 'PAGE 1: ', shortLabel: 'CORE' },
    { id: 'gear', prefix: 'PAGE 2: ', shortLabel: 'GEAR' },
    { id: 'powers', prefix: 'PAGE 3: ', shortLabel: 'POWERS' },
    { id: 'bio', prefix: 'PAGE 4: ', shortLabel: 'BIO' },
    { id: 'all', shortLabel: 'ALL PAGES' },
  ];

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <header className="no-print flex h-16 shrink-0 items-center justify-between gap-3 border-t-2 border-t-faction-trim border-b-2 border-chrome-border bg-chrome px-4 text-chrome-ink">
      {/* Left: Brand & Compact Faction Seal */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setView('hub')}
          className="flex items-center gap-2.5 rounded px-1.5 py-0.5 text-left transition hover:bg-chrome-elevated"
          title="Open Profile Hub (Character Select)"
        >
          <CrestImage relPath={activeCrest} fallbackKey="base-simple" alt="HoA Crest" className="h-9 w-9 object-contain" />
          <div className="leading-none">
            <div className="font-sheet-serif wow-text-shadow text-base font-bold tracking-widest text-chrome-ink">
              CHAMPIONS OF AZEROTH
            </div>
            <div className="font-wow-ui mt-0.5 text-xs italic text-chrome-muted">
              Heroes of Azeroth · 5e Sheet<span className="sr-only"> Profile Hub</span>
            </div>
          </div>
        </button>

        <div
          className="hidden items-center gap-1.5 rounded border border-faction-trim/65 bg-chrome-elevated px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-faction-secondary xl:inline-flex"
          title={`Faction Frame: ${factionMeta.name} (${factionThemeMode})`}
        >
          <CrestImage
            relPath={factionMeta.crestPath}
            fallbackKey={factionMeta.fallbackKey}
            alt={factionMeta.name}
            className="h-4 w-4 object-contain"
          />
          <span>{factionMeta.name}</span>
        </div>
      </div>

      {/* Center: Blizzard Page Tabs */}
      <nav className="wow-tab-bar flex items-center gap-1.5 rounded-md border border-chrome-border bg-chrome-elevated p-0.5">
        {pageTabs.map((tab) => {
          const isActive = activeView === 'character' && sheetPage === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              disabled={!activeCharacter}
              onClick={() => setSheetPage(tab.id)}
              className={`wow-tab rounded px-3 py-1 text-[13px] font-bold tracking-wide transition disabled:cursor-not-allowed disabled:border-[var(--wow-btn-disabled-border)] disabled:bg-[var(--wow-btn-disabled-bg)] disabled:text-[var(--wow-btn-disabled-text)] ${
                isActive
                  ? 'wow-tab-active bg-faction-trim text-faction-on-trim shadow-sm'
                  : 'wow-tab-inactive text-chrome-muted hover:text-chrome-ink'
              }`}
            >
              {tab.prefix && <span className="hidden 2xl:inline">{tab.prefix}</span>}
              {tab.shortLabel}
            </button>
          );
        })}
      </nav>

      {/* Right: Clean 5-Control Cluster (Hero Switcher, Level Up, + New Hero, ThemePicker, Tools) */}
      <div className="flex items-center gap-2">
        <div ref={switcherRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setToolsOpen(false);
              setSwitcherOpen((o) => !o);
            }}
            className="wow-btn-dark-gold flex items-center gap-1.5 rounded border border-chrome-border bg-chrome-elevated px-3 py-1 text-[13px] text-chrome-ink transition hover:border-faction-trim"
            title="Hot-switch character profile"
          >
            <Shield className="h-3.5 w-3.5 text-faction-secondary" />
            <span className="max-w-40 truncate font-semibold">
              {activeCharacter ? `${activeCharacter.name} (Lv.${totalLevel})` : 'No Active Hero'}
            </span>
            <ChevronDown className="h-3.5 w-3.5 text-chrome-muted" />
          </button>

          {switcherOpen && (
            <div
              data-hoa-popover="true"
              className="absolute right-0 z-50 mt-2 w-80 rounded-lg border border-faction-trim/70 bg-chrome p-4 text-chrome-ink shadow-2xl"
            >
              <div className="mb-2 flex items-center justify-between px-1 py-0.5">
                <span className="text-xs font-bold uppercase tracking-wider text-chrome-muted">
                  Saved Champions ({profiles.length})
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSwitcherOpen(false);
                    onOpenCreate();
                  }}
                  className="text-xs font-semibold text-faction-secondary hover:underline"
                >
                  + New Hero
                </button>
              </div>
              {profiles.length === 0 ? (
                <p className="px-2 py-3 text-sm text-chrome-muted">No saved profiles yet.</p>
              ) : (
                <div className="max-h-72 space-y-1 overflow-y-auto">
                  {profiles.map((p) => {
                    const isActive = p.id === activeProfileId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          void selectProfile(p.id, 'character');
                          setSwitcherOpen(false);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left transition ${
                          isActive
                            ? 'border border-faction-trim bg-chrome-elevated text-chrome-ink'
                            : 'border border-transparent text-chrome-muted hover:bg-chrome-elevated hover:text-chrome-ink'
                        }`}
                      >
                        <CrestImage
                          relPath={getClassCrestRelPath(p.primaryClassId)}
                          fallbackKey={p.primaryClassId === 'evoker' ? 'evoker' : 'default'}
                          alt={p.primaryClassId}
                          className="h-5 w-5 shrink-0 object-contain"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-semibold">{p.name}</div>
                          <div className="truncate text-xs opacity-80">
                            Lv.{p.totalLevel} {p.raceId.replace(/_/g, ' ')} {p.primaryClassId.replace(/_/g, ' ')}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              <div className="mt-2 border-t border-chrome-border pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setView('hub');
                    setSwitcherOpen(false);
                  }}
                  className="w-full rounded bg-chrome-elevated px-2.5 py-1.5 text-center text-xs font-semibold text-faction-secondary hover:opacity-90"
                >
                  Open Profile Hub
                </button>
              </div>
            </div>
          )}
        </div>

        {activeCharacter && totalLevel < 20 && (
          <button
            type="button"
            onClick={openLevelUp}
            className="wow-btn-primary hidden items-center gap-1.5 rounded border border-faction-trim/75 bg-chrome-elevated px-3 py-1 text-[13px] font-bold text-chrome-ink transition md:inline-flex"
            title="Open Guided Level-Up Wizard"
          >
            <ArrowUpCircle className="h-4 w-4 text-faction-secondary" />
            <span>Level Up</span>
          </button>
        )}

        <button
          type="button"
          onClick={onOpenCreate}
          className="wow-btn-primary inline-flex items-center gap-1.5 rounded bg-faction-trim px-3 py-1 text-[13px] font-bold text-faction-on-trim transition hover:opacity-90"
        >
          <Plus className="h-4 w-4" />
          <span>New Hero</span>
        </button>

        <button
          type="button"
          onClick={() => void exportFullBackup()}
          className="wow-btn-dark-gold hidden items-center gap-1 rounded px-2.5 py-1 text-xs font-bold xl:inline-flex"
          title="Save Backup (.json): Keep a portable copy of all heroes and homebrew across browsers or folders"
        >
          <Archive className="h-3.5 w-3.5" />
          <span>Save Backup</span>
        </button>
        <button
          type="button"
          onClick={() => backupInputRef.current?.click()}
          className="wow-btn-dark-gold hidden items-center gap-1 rounded px-2.5 py-1 text-xs font-bold xl:inline-flex"
          title="Load Backup (.json): Restore saved heroes and homebrew from a backup file"
        >
          <FolderUp className="h-3.5 w-3.5" />
          <span>Load Backup</span>
        </button>

        <ThemePicker />

        {/* Tools Popover (Surface Mode, Zoom, Search/Hub, Import/Export/Duplicate/Print) */}
        <div ref={toolsRef} className="relative">
          <button
            type="button"
            onClick={() => {
              setSwitcherOpen(false);
              setToolsOpen((o) => !o);
            }}
            className="wow-btn-secondary inline-flex items-center gap-1.5 rounded border border-chrome-border bg-chrome-elevated px-3 py-1 text-[13px] font-semibold text-chrome-ink transition hover:border-faction-trim"
            title="Sheet Tools, Zoom, Surface, Search & Export"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-faction-secondary" />
            <span className="hidden sm:inline">Tools</span>
            <ChevronDown className="h-3.5 w-3.5 text-chrome-muted" />
          </button>

          {toolsOpen && (
            <div
              data-hoa-popover="true"
              className="absolute right-0 z-50 mt-2 w-80 space-y-3 rounded-lg border border-faction-trim/70 bg-chrome p-4 text-chrome-ink shadow-2xl"
            >
              {/* Sheet Surface */}
              <div>
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-chrome-muted">
                  Sheet Surface
                </div>
                <div className="grid grid-cols-2 gap-1.5 rounded border border-chrome-border bg-chrome-elevated p-1">
                  <button
                    type="button"
                    aria-label="WoW Stone surface"
                    aria-pressed={surfaceMode === 'stone'}
                    onClick={() => setSurfaceMode('stone')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-bold transition ${
                      surfaceMode === 'stone'
                        ? 'bg-faction-trim text-faction-on-trim shadow-sm'
                        : 'text-chrome-muted hover:text-chrome-ink'
                    }`}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>WoW Stone</span>
                  </button>
                  <button
                    type="button"
                    aria-label="Parchment surface"
                    aria-pressed={surfaceMode === 'parchment'}
                    onClick={() => setSurfaceMode('parchment')}
                    className={`inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-bold transition ${
                      surfaceMode === 'parchment'
                        ? 'bg-faction-trim text-faction-on-trim shadow-sm'
                        : 'text-chrome-muted hover:text-chrome-ink'
                    }`}
                  >
                    <ScrollText className="h-3.5 w-3.5" />
                    <span>Parchment</span>
                  </button>
                </div>
              </div>

              {/* Sheet Zoom */}
              <div>
                <div className="mb-1.5 flex items-center justify-between text-xs font-bold uppercase tracking-wider text-chrome-muted">
                  <span>Sheet Scale</span>
                  <span className="text-chrome-ink tabular-nums">{uiScale}%</span>
                </div>
                <div className="grid grid-cols-[auto_1fr_auto] items-center gap-1.5 rounded border border-chrome-border bg-chrome-elevated p-1">
                  <button
                    type="button"
                    aria-label="Zoom out sheet"
                    disabled={uiScale <= UI_SCALE_STEPS[0]}
                    onClick={zoomOut}
                    className="wow-btn-secondary rounded px-3 py-1 text-sm font-bold"
                  >
                    −
                  </button>
                  <button
                    type="button"
                    onClick={resetScale}
                    title="Reset sheet zoom to 100%"
                    className="rounded px-2 py-1 text-center text-xs font-bold tabular-nums text-chrome-ink hover:bg-chrome"
                  >
                    Reset (100%)
                  </button>
                  <button
                    type="button"
                    aria-label="Zoom in sheet"
                    disabled={uiScale >= UI_SCALE_STEPS[UI_SCALE_STEPS.length - 1]}
                    onClick={zoomIn}
                    className="wow-btn-secondary rounded px-3 py-1 text-sm font-bold"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* Quick Navigation */}
              <div className="border-t border-chrome-border pt-2.5">
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-chrome-muted">
                  Navigation &amp; Compendium
                </div>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      openCompendium('all');
                    }}
                    className="flex w-full items-center justify-between rounded border border-chrome-border bg-chrome-elevated px-3 py-2 text-xs font-semibold text-chrome-ink transition hover:border-faction-trim"
                    title="Open Compendium Quick-Search (Ctrl+K)"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Search className="h-3.5 w-3.5 text-faction-trim" />
                      <span>Compendium Search</span>
                    </span>
                    <kbd className="rounded bg-chrome px-1.5 py-0.5 text-xs text-chrome-muted">Ctrl+K</kbd>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      setView('hub');
                    }}
                    className="flex w-full items-center gap-2 rounded border border-chrome-border bg-chrome-elevated px-3 py-2 text-xs font-semibold text-chrome-ink transition hover:border-faction-trim"
                  >
                    <Users className="h-3.5 w-3.5 text-faction-secondary" />
                    <span>Profile Hub (Character Select)</span>
                  </button>
                </div>
              </div>

              {/* Hero File & Print */}
              <div className="border-t border-chrome-border pt-2.5">
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-chrome-muted">
                  Hero File &amp; Print
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    disabled={!activeProfileId}
                    onClick={() => {
                      if (activeProfileId) void duplicateProfile(activeProfileId);
                      setToolsOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-chrome-border bg-chrome-elevated px-2.5 py-2 text-xs font-semibold text-chrome-ink hover:border-faction-trim disabled:cursor-not-allowed disabled:border-[var(--wow-btn-disabled-border)] disabled:bg-[var(--wow-btn-disabled-bg)] disabled:text-[var(--wow-btn-disabled-text)]"
                    title="Duplicate Active Hero"
                  >
                    <Copy className="h-3.5 w-3.5 text-current" />
                    <span>Duplicate</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      handleImportClick();
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-chrome-border bg-chrome-elevated px-2.5 py-2 text-xs font-semibold text-chrome-ink hover:border-faction-trim"
                    title="Import Hero JSON"
                  >
                    <Upload className="h-3.5 w-3.5 text-faction-secondary" />
                    <span>Import JSON</span>
                  </button>
                  <button
                    type="button"
                    disabled={!activeProfileId}
                    onClick={() => {
                      if (activeProfileId) void exportProfile(activeProfileId);
                      setToolsOpen(false);
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-chrome-border bg-chrome-elevated px-2.5 py-2 text-xs font-semibold text-chrome-ink hover:border-faction-trim disabled:cursor-not-allowed disabled:border-[var(--wow-btn-disabled-border)] disabled:bg-[var(--wow-btn-disabled-bg)] disabled:text-[var(--wow-btn-disabled-text)]"
                    title="Export Hero JSON"
                  >
                    <Download className="h-3.5 w-3.5 text-current" />
                    <span>Export JSON</span>
                  </button>
                  <button
                    type="button"
                    disabled={!activeCharacter}
                    onClick={() => {
                      setToolsOpen(false);
                      window.print();
                    }}
                    className="inline-flex items-center justify-between rounded border border-chrome-border bg-chrome-elevated px-2.5 py-2 text-xs font-semibold text-chrome-ink hover:border-faction-trim disabled:cursor-not-allowed disabled:border-[var(--wow-btn-disabled-border)] disabled:bg-[var(--wow-btn-disabled-bg)] disabled:text-[var(--wow-btn-disabled-text)]"
                    title="Print Character Sheet (Ctrl+P)"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Printer className="h-3.5 w-3.5 text-current" />
                      <span>Print</span>
                    </span>
                    <kbd className="rounded bg-chrome px-1 text-xs text-chrome-muted">^P</kbd>
                  </button>
                </div>
              </div>

              {/* Full Browser Backup & Restore */}
              <div className="border-t border-chrome-border pt-2.5">
                <div className="mb-1.5 text-xs font-bold uppercase tracking-wider text-chrome-muted">
                  Full Backup &amp; Restore
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      void exportFullBackup();
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-chrome-border bg-chrome-elevated px-2.5 py-2 text-xs font-semibold text-chrome-ink hover:border-faction-trim"
                    title="Download all saved heroes and homebrew in one JSON backup file"
                  >
                    <Archive className="h-3.5 w-3.5 text-faction-secondary" />
                    <span>Backup All Data</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setToolsOpen(false);
                      backupInputRef.current?.click();
                    }}
                    className="inline-flex items-center gap-1.5 rounded border border-chrome-border bg-chrome-elevated px-2.5 py-2 text-xs font-semibold text-chrome-ink hover:border-faction-trim"
                    title="Restore heroes and homebrew from a full backup JSON file"
                  >
                    <FolderUp className="h-3.5 w-3.5 text-faction-secondary" />
                    <span>Restore Backup</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void importProfile(file);
            e.target.value = '';
          }}
        />
        <input
          ref={backupInputRef}
          type="file"
          accept=".json,application/json"
          aria-label="Restore Backup JSON"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void restoreFullBackup(file);
            e.target.value = '';
          }}
        />
      </div>
    </header>
  );
}
