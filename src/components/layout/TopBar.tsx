import { useCallback, useRef, useState } from 'react';
import {
  ChevronDown,
  Library,
  Shield,
  Download,
  FlaskConical,
  Menu,
  Minus,
  Plus,
  Printer,
  Settings2,
  Undo2,
  Upload,
} from 'lucide-react';
import { useProfileStore, type SheetPage } from '../../store/useProfileStore.js';
import { useInspectorStore } from '../../store/useInspectorStore.js';
import { useHomebrewStore } from '../../store/useHomebrewStore.js';
import { useUiScaleStore } from '../../store/useUiScaleStore.js';
import { useDismiss } from '../shared/useDismiss.js';
import { ThemePicker } from './ThemePicker.js';

const PAGE_TABS: { id: SheetPage; label: string }[] = [
  { id: 'core', label: 'Core' },
  { id: 'gear', label: 'Gear' },
  { id: 'powers', label: 'Powers' },
  { id: 'bio', label: 'Bio' },
  { id: 'all', label: 'All Pages' },
];

function MenuItem({
  icon,
  label,
  hint,
  onClick,
  disabled,
  danger,
}: {
  icon: React.ReactNode;
  label: string;
  hint?: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-start gap-3 rounded-md px-2.5 py-2 text-left transition hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50 ${
        danger ? 'text-danger' : 'text-text'
      }`}
    >
      <span className="mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center text-text-muted">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-semibold leading-tight">{label}</span>
        {hint && <span className="mt-0.5 block text-[11px] leading-tight text-text-muted">{hint}</span>}
      </span>
    </button>
  );
}

function Brand({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex shrink-0 items-center gap-2.5 rounded-md py-1 pr-1.5 text-left transition hover:opacity-85"
      title="Main menu"
    >
      <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-accent text-on-accent">
        <Shield className="h-4 w-4" strokeWidth={2.25} />
      </span>
      <span className="hidden font-display text-[15px] font-bold uppercase tracking-[0.13em] text-text sm:block">
        Heroes of Azeroth<span className="sr-only"> · Main menu</span>
      </span>
    </button>
  );
}

function HomebrewMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  const exportPack = useHomebrewStore((s) => s.exportPack);
  const importPack = useHomebrewStore((s) => s.importPack);
  const openCompendium = useInspectorStore((s) => s.openCompendium);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        className="topbar-btn"
        title="Campaign Homebrew Library"
      >
        <FlaskConical className="h-4 w-4" />
        <span className="hidden md:inline">Homebrew</span>
        <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div
          data-hoa-popover="true"
          role="menu"
          className="topbar-menu w-64"
        >
          <div className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
            Campaign Homebrew Library
          </div>
          <MenuItem
            icon={<Upload className="h-4 w-4" />}
            label="Import library…"
            hint="Merge a homebrew .json pack"
            onClick={() => {
              fileRef.current?.click();
              close();
            }}
          />
          <MenuItem
            icon={<Download className="h-4 w-4" />}
            label="Export library"
            hint="Save your homebrew as .json"
            onClick={() => {
              void exportPack();
              close();
            }}
          />
          <MenuItem
            icon={<Settings2 className="h-4 w-4" />}
            label="Manage library"
            hint="Browse homebrew in the Compendium"
            onClick={() => {
              openCompendium('all', { homebrewOnly: true });
              close();
            }}
          />
        </div>
      )}
      <input
        ref={fileRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void importPack(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}

function SheetMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(ref, open, close);
  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const exportProfile = useProfileStore((s) => s.exportProfile);
  const revertActiveLevel = useProfileStore((s) => s.revertActiveLevel);
  const scale = useUiScaleStore((s) => s.scale);
  const zoomIn = useUiScaleStore((s) => s.zoomIn);
  const zoomOut = useUiScaleStore((s) => s.zoomOut);
  const resetScale = useUiScaleStore((s) => s.resetScale);

  const totalLevel = activeCharacter ? activeCharacter.classes.reduce((s, c) => s + c.level, 0) : 1;
  const canRevert = Boolean(activeCharacter && totalLevel > 1 && activeCharacter.levelHistory.length > 0);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="topbar-icon-btn"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Sheet menu"
        title="Menu"
      >
        <Menu className="h-4 w-4" />
      </button>
      {open && (
        <div
          data-hoa-popover="true"
          role="menu"
          className="topbar-menu w-60"
        >
          <MenuItem
            icon={<Download className="h-4 w-4" />}
            label="Export hero"
            hint="Save as .json backup"
            disabled={!activeCharacter}
            onClick={() => {
              if (activeCharacter) void exportProfile(activeCharacter.id);
              close();
            }}
          />
          <MenuItem
            icon={<Printer className="h-4 w-4" />}
            label="Print sheet"
            hint="White page · black ink"
            onClick={() => {
              close();
              window.setTimeout(() => window.print(), 50);
            }}
          />
          <div className="my-1 h-px bg-border" />
          <MenuItem
            icon={<Undo2 className="h-4 w-4" />}
            label="Revert last level"
            hint={canRevert ? `Back to level ${totalLevel - 1}` : 'No level-up to undo'}
            disabled={!canRevert}
            onClick={() => {
              close();
              if (window.confirm(`Revert ${activeCharacter?.name ?? 'this hero'} to level ${totalLevel - 1}?`)) {
                void revertActiveLevel();
              }
            }}
          />
          <div className="my-1 h-px bg-border" />
          <div className="flex items-center justify-between px-2.5 py-1.5 text-[13px] text-text">
            <span className="text-text-muted">Zoom</span>
            <div className="flex items-center gap-1">
              <button type="button" className="icon-btn h-7 w-7" onClick={zoomOut} aria-label="Zoom out">
                <Minus className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={resetScale}
                className="w-12 rounded px-1 text-center text-xs font-semibold tabular-nums hover:bg-surface-2"
                title="Reset zoom"
              >
                {scale}%
              </button>
              <button type="button" className="icon-btn h-7 w-7" onClick={zoomIn} aria-label="Zoom in">
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function TopBar() {
  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const activeView = useProfileStore((s) => s.activeView);
  const sheetPage = useProfileStore((s) => s.sheetPage);
  const setView = useProfileStore((s) => s.setView);
  const setSheetPage = useProfileStore((s) => s.setSheetPage);
  const openCompendium = useInspectorStore((s) => s.openCompendium);

  const onSheet = activeView === 'character' && Boolean(activeCharacter);

  return (
    <header className="no-print relative flex h-[60px] shrink-0 items-center gap-3 border-b border-border bg-surface px-4 text-text lg:px-6">
      <Brand onClick={() => setView('hub')} />

      {onSheet ? (
        <nav
          className="topbar-tabs mx-auto min-w-0 overflow-x-auto lg:absolute lg:left-1/2 lg:-translate-x-1/2"
          aria-label="Sheet pages"
        >
          {PAGE_TABS.map((tab) => {
            const isActive = sheetPage === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => setSheetPage(tab.id)}
                className={`topbar-tab ${isActive ? 'topbar-tab-active' : ''}`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      ) : null}
      <div className="flex-1" />

      <div className="flex shrink-0 items-center gap-2">
        {!onSheet && <HomebrewMenu />}
        <button
          type="button"
          onClick={() => openCompendium('all')}
          className="topbar-btn"
          title="Compendium (Ctrl+K)"
        >
          <Library className="h-4 w-4" />
          <span className="hidden md:inline">Compendium</span>
        </button>
        <ThemePicker />
        {onSheet && <SheetMenu />}
      </div>
    </header>
  );
}
