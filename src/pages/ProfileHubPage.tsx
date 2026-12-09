import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  Download,
  FileDown,
  FileUp,
  LayoutGrid,
  List,
  MoreVertical,
  Package,
  Pencil,
  Plus,
  Printer,
  Search,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import type { FactionId, ProfileSummary } from '../types/index.js';
import { getAutoThemeForCharacter, isRegisteredSheetThemeId } from '../themes/themeRegistry.js';
import { computeCharacterStats, getClassById, getRaceById, getSpecialHeritageById, getSubraceById } from '../engine/index.js';
import * as storage from '../services/profileStorage.js';
import { useProfileStore } from '../store/useProfileStore.js';
import { useThemeStore } from '../store/useThemeStore.js';
import { useDismiss } from '../components/shared/useDismiss.js';
import { xpProgress } from '../components/shared/sheetUtils.js';

type HeroStats = { hp: number; maxHp: number; ac: number; xpPct: number | null; portrait?: string; bytes: number };
type SortMode = 'recent' | 'name' | 'level';
type FactionFilter = 'all' | FactionId;

function nameplateThemeFor(p: ProfileSummary): string {
  const pref = p.themePreference;
  if (pref?.mode === 'manual' && pref.themeId && isRegisteredSheetThemeId(pref.themeId)) return pref.themeId;
  return getAutoThemeForCharacter(p);
}

function lineageFor(p: ProfileSummary): string {
  const heritage = getSpecialHeritageById(p.specialHeritageId);
  const race = getRaceById(p.raceId);
  const sub = getSubraceById(p.raceId, p.subraceId);
  return heritage?.name ?? sub?.name ?? race?.name ?? p.raceId.replace(/_/g, ' ');
}

function relativeTime(iso: string): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return 'Edited a while ago';
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 1) return 'Edited just now';
  if (mins < 60) return `Edited ${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `Edited ${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `Edited ${days} day${days === 1 ? '' : 's'} ago`;
  const weeks = Math.round(days / 7);
  if (days < 30) return `Edited ${weeks} week${weeks === 1 ? '' : 's'} ago`;
  const months = Math.round(days / 30);
  if (months < 12) return `Edited ${months} month${months === 1 ? '' : 's'} ago`;
  return `Edited ${Math.round(months / 12)} year(s) ago`;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** Loads every saved hero once to show HP, AC, XP and portrait on the cards. */
function useHeroStats(profiles: ProfileSummary[]): Record<string, HeroStats> {
  const [stats, setStats] = useState<Record<string, HeroStats>>({});
  const key = profiles.map((p) => `${p.id}:${p.updatedAt}`).join('|');
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const next: Record<string, HeroStats> = {};
      for (const p of profiles) {
        try {
          const char = await storage.loadProfile(p.id);
          const d = computeCharacterStats(char);
          const xp = xpProgress(char.xp ?? 0, d.totalLevel);
          next[p.id] = {
            hp: char.currentHp,
            maxHp: d.maxHp,
            ac: d.armorClass,
            xpPct: xp.next === null ? null : Math.round(xp.ratio * 100),
            portrait: char.portraitDataUrl,
            bytes: JSON.stringify(char).length,
          };
        } catch {
          // A damaged profile still shows its card, just without stats.
        }
      }
      if (!cancelled) setStats(next);
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return stats;
}

function HeroMenu({ p, onRename }: { p: ProfileSummary; onRename: () => void }) {
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => {
    setOpen(false);
    setConfirmDelete(false);
  }, []);
  useDismiss(ref, open, close);
  const selectProfile = useProfileStore((s) => s.selectProfile);
  const setSheetPage = useProfileStore((s) => s.setSheetPage);
  const duplicateProfile = useProfileStore((s) => s.duplicateProfile);
  const deleteProfile = useProfileStore((s) => s.deleteProfile);
  const exportProfile = useProfileStore((s) => s.exportProfile);

  const itemBase = 'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[13px] hover:bg-surface-2';
  const item = `${itemBase} text-text`;

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${p.name}`}
        className="rounded-md p-1.5 text-text-muted hover:bg-surface-2 hover:text-text"
      >
        <MoreVertical className="h-4 w-4" />
      </button>
      {open && (
        <div data-hoa-popover="true" role="menu" className="topbar-menu mt-1 w-48">
          <button type="button" role="menuitem" className={item} onClick={() => { close(); onRename(); }}>
            <Pencil className="h-4 w-4 text-text-muted" /> Rename
          </button>
          <button type="button" role="menuitem" className={item} onClick={() => { close(); void duplicateProfile(p.id); }}>
            <Copy className="h-4 w-4 text-text-muted" /> Duplicate
          </button>
          <button type="button" role="menuitem" className={item} onClick={() => { close(); void exportProfile(p.id); }}>
            <FileDown className="h-4 w-4 text-text-muted" /> Export JSON
          </button>
          <button
            type="button"
            role="menuitem"
            className={item}
            onClick={() => {
              close();
              void selectProfile(p.id, 'character').then(() => {
                setSheetPage('all');
                window.setTimeout(() => window.print(), 300);
              });
            }}
          >
            <Printer className="h-4 w-4 text-text-muted" /> Print sheet
          </button>
          <div className="my-1 h-px bg-border" />
          {confirmDelete ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5">
              <button
                type="button"
                onClick={() => {
                  close();
                  void deleteProfile(p.id);
                }}
                className="flex-1 rounded-md bg-danger px-2 py-1 text-xs font-semibold text-on-danger"
              >
                Delete {p.name.split(' ')[0]}
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} aria-label="Cancel delete" className="rounded p-1 text-text-muted hover:text-text">
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button type="button" role="menuitem" className={`${itemBase} text-danger`} onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" /> Delete hero
            </button>
          )}
        </div>
      )}
    </div>
  );
}

function FactionPill({ faction }: { faction: FactionId }) {
  const mode = useThemeStore((s) => s.resolvedMode);
  return (
    <span
      data-faction={faction}
      data-mode={mode}
      className="inline-flex items-center gap-1.5 rounded-full border border-border bg-surface px-2 py-0.5 text-[11px] capitalize text-text-muted"
    >
      <span className="h-2 w-2 rounded-full bg-accent" />
      {faction}
    </span>
  );
}

function RenameForm({ p, onDone }: { p: ProfileSummary; onDone: () => void }) {
  const [text, setText] = useState(p.name);
  const renameProfile = useProfileStore((s) => s.renameProfile);
  return (
    <form
      className="flex items-center gap-1"
      onSubmit={(e) => {
        e.preventDefault();
        void renameProfile(p.id, text);
        onDone();
      }}
    >
      <input
        type="text"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="wow-input h-8 w-full px-2 text-sm"
        aria-label="Hero name"
        autoFocus
      />
      <button type="submit" className="rounded p-1.5 text-text-muted hover:text-text" aria-label="Save name">
        <Check className="h-4 w-4" />
      </button>
      <button type="button" onClick={onDone} className="rounded p-1.5 text-text-muted hover:text-text" aria-label="Cancel rename">
        <X className="h-4 w-4" />
      </button>
    </form>
  );
}

function HeroCard({ p, stats, isActive }: { p: ProfileSummary; stats?: HeroStats; isActive: boolean }) {
  const [renaming, setRenaming] = useState(false);
  const selectProfile = useProfileStore((s) => s.selectProfile);
  const cls = getClassById(p.primaryClassId);
  const spec = cls?.specializations.find((s) => s.id === p.primarySpecId);
  const open = () => void selectProfile(p.id, 'character');
  const sub = [lineageFor(p), cls?.name ?? p.primaryClassId.replace(/_/g, ' '), spec?.name].filter(Boolean).join(' · ');

  return (
    <article
      data-theme={nameplateThemeFor(p)}
      className={`flex flex-col overflow-visible rounded-md border bg-surface transition hover:border-border-strong ${
        isActive ? 'border-accent' : 'border-border'
      }`}
    >
      <button
        type="button"
        onClick={open}
        title={`Open ${p.name}`}
        className="relative h-[76px] rounded-t-md border-b-2 border-race-trim bg-race-banner text-left"
      >
        <span className="absolute inset-x-4 top-4 flex items-center gap-2" aria-hidden="true">
          <span className="nameplate-gem" />
          <span className="nameplate-rule" />
        </span>
        <span className="absolute right-4 top-2.5 rounded-full border border-race-trim bg-race-banner px-2 py-0.5 text-[11px] font-bold text-race-on-banner">
          LV {p.totalLevel}
        </span>
      </button>
      <div className="relative px-[18px] pb-4">
        <div className="-mt-10 flex items-end justify-between">
          <button
            type="button"
            onClick={open}
            aria-label={`Open ${p.name}`}
            className="flex h-[76px] w-[76px] items-center justify-center overflow-hidden rounded-full border-[3px] border-race-trim bg-surface-2"
          >
            {stats?.portrait ? (
              <img src={stats.portrait} alt="" className="h-full w-full object-cover" />
            ) : (
              <User className="h-8 w-8 text-text-muted" />
            )}
          </button>
          <FactionPill faction={p.faction} />
        </div>
        <div className="mt-3">
          {renaming ? (
            <RenameForm p={p} onDone={() => setRenaming(false)} />
          ) : (
            <h3 className="truncate font-display text-lg font-bold tracking-wide text-text" style={{ fontVariant: 'small-caps' }}>
              {p.name}
            </h3>
          )}
          <p className="truncate text-xs text-text-muted">{sub}</p>
        </div>
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          {[
            { label: 'HP', value: stats ? `${stats.hp}/${stats.maxHp}` : '—' },
            { label: 'AC', value: stats ? stats.ac : '—' },
            { label: 'XP', value: stats ? (stats.xpPct === null ? 'Max' : `${stats.xpPct}%`) : '—' },
          ].map((s) => (
            <div key={s.label} className="rounded-md bg-surface-2 px-2.5 py-1.5">
              <div className="text-[10px] text-text-muted">{s.label}</div>
              <div className="text-sm font-bold text-text">{s.value}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-auto flex items-center justify-between gap-2 border-t border-border px-[18px] py-3">
        <span className="truncate text-[11px] text-text-muted">{relativeTime(p.updatedAt)}</span>
        <span className="flex items-center gap-1">
          <button type="button" onClick={open} className="wow-btn-primary min-h-0 px-2.5 py-1 text-xs">
            Open <ArrowRight className="h-3 w-3" />
          </button>
          <HeroMenu p={p} onRename={() => setRenaming(true)} />
        </span>
      </div>
    </article>
  );
}

function HeroRow({ p, stats, isActive }: { p: ProfileSummary; stats?: HeroStats; isActive: boolean }) {
  const [renaming, setRenaming] = useState(false);
  const selectProfile = useProfileStore((s) => s.selectProfile);
  const cls = getClassById(p.primaryClassId);
  const spec = cls?.specializations.find((s) => s.id === p.primarySpecId);
  return (
    <div
      data-theme={nameplateThemeFor(p)}
      className={`flex items-center gap-4 rounded-md border bg-surface px-4 py-3 ${isActive ? 'border-accent' : 'border-border'}`}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-race-trim bg-surface-2">
        {stats?.portrait ? <img src={stats.portrait} alt="" className="h-full w-full object-cover" /> : <User className="h-5 w-5 text-text-muted" />}
      </span>
      <div className="min-w-0 flex-1">
        {renaming ? (
          <RenameForm p={p} onDone={() => setRenaming(false)} />
        ) : (
          <div className="truncate font-display text-base font-bold text-text" style={{ fontVariant: 'small-caps' }}>
            {p.name}
          </div>
        )}
        <div className="truncate text-xs text-text-muted">
          Level {p.totalLevel} · {[lineageFor(p), cls?.name, spec?.name].filter(Boolean).join(' · ')}
        </div>
      </div>
      <FactionPill faction={p.faction} />
      <span className="hidden w-24 text-xs text-text-muted md:block">{stats ? `HP ${stats.hp}/${stats.maxHp}` : ''}</span>
      <span className="hidden w-14 text-xs text-text-muted md:block">{stats ? `AC ${stats.ac}` : ''}</span>
      <span className="hidden w-36 truncate text-[11px] text-text-muted lg:block">{relativeTime(p.updatedAt)}</span>
      <button type="button" onClick={() => void selectProfile(p.id, 'character')} className="wow-btn-primary min-h-0 px-2.5 py-1 text-xs">
        Open <ArrowRight className="h-3 w-3" />
      </button>
      <HeroMenu p={p} onRename={() => setRenaming(true)} />
    </div>
  );
}

export function ProfileHub({ onOpenCreate }: { onOpenCreate: () => void }) {
  const heroInputRef = useRef<HTMLInputElement>(null);
  const bundleInputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [faction, setFaction] = useState<FactionFilter>('all');
  const [sort, setSort] = useState<SortMode>('recent');
  const [layout, setLayout] = useState<'grid' | 'list'>('grid');

  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const storageInfo = useProfileStore((s) => s.storageInfo);
  const seedDemoRoster = useProfileStore((s) => s.seedDemoRoster);
  const importProfile = useProfileStore((s) => s.importProfile);
  const exportFullBackup = useProfileStore((s) => s.exportFullBackup);
  const restoreFullBackup = useProfileStore((s) => s.restoreFullBackup);
  const stats = useHeroStats(profiles);

  const storageOk = storageInfo.mode === 'browser-localStorage';
  const totalBytes = Object.values(stats).reduce((a, s) => a + s.bytes, 0);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return profiles
      .filter((p) => faction === 'all' || p.faction === faction)
      .filter((p) => {
        if (!q) return true;
        const cls = getClassById(p.primaryClassId)?.name ?? '';
        return `${p.name} ${lineageFor(p)} ${cls}`.toLowerCase().includes(q);
      })
      .sort((a, b) =>
        sort === 'name'
          ? a.name.localeCompare(b.name)
          : sort === 'level'
            ? b.totalLevel - a.totalLevel || a.name.localeCompare(b.name)
            : b.updatedAt.localeCompare(a.updatedAt)
      );
  }, [profiles, query, faction, sort]);

  return (
    <div className="flex min-h-full flex-col">
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-6 pb-10 pt-12 lg:px-16">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <div className="font-display text-[13px] font-bold uppercase tracking-[0.25em] text-accent-text">
              Champions of Azeroth · 5e
            </div>
            <h1 className="mt-2 font-display text-[44px] font-bold leading-tight tracking-wide text-text" style={{ fontVariant: 'small-caps' }}>
              Choose Your Hero
            </h1>
            <p className="mt-2 text-[15px] text-text-muted">
              Pick up where you left off, or forge a new champion with the guided builder.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => heroInputRef.current?.click()} className="wow-btn-secondary h-10 px-4 text-[13px] font-medium">
              <FileUp className="h-4 w-4" />
              Import hero
            </button>
            <button
              type="button"
              onClick={() => bundleInputRef.current?.click()}
              className="wow-btn-secondary h-10 px-4 text-[13px] font-medium"
              title="Import a bundle of heroes and homebrew (.json backup)"
            >
              <Package className="h-4 w-4" />
              Import bundle
            </button>
            <button type="button" onClick={onOpenCreate} className="wow-btn-primary h-10 px-5 text-[15px]">
              <Plus className="h-4 w-4" />
              New hero
            </button>
          </div>
        </div>

        {profiles.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <label className="relative w-full max-w-[300px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search heroes…"
                aria-label="Search heroes"
                className="wow-input h-[34px] w-full pl-9 pr-3 text-[13px]"
              />
            </label>
            <div className="seg" role="group" aria-label="Filter by faction">
              {(['all', 'alliance', 'horde', 'neutral'] as FactionFilter[]).map((f) => (
                <button key={f} type="button" aria-pressed={faction === f} onClick={() => setFaction(f)} className="seg-item capitalize">
                  {f}
                </button>
              ))}
            </div>
            <div className="flex-1" />
            <label className="relative inline-flex items-center">
              <span className="sr-only">Sort heroes</span>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortMode)}
                className="wow-input h-[34px] appearance-none pl-3 pr-8 text-xs"
              >
                <option value="recent">Sort: Last played</option>
                <option value="name">Sort: Name</option>
                <option value="level">Sort: Level</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-text-muted" />
            </label>
            <div className="seg" role="group" aria-label="Layout">
              <button type="button" aria-pressed={layout === 'grid'} aria-label="Grid view" onClick={() => setLayout('grid')} className="seg-item px-2">
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button type="button" aria-pressed={layout === 'list'} aria-label="List view" onClick={() => setLayout('list')} className="seg-item px-2">
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

        {profiles.length === 0 ? (
          <div className="flex flex-col items-center rounded-md border border-dashed border-border-strong px-6 py-16 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] border-accent text-accent-text">
              <Plus className="h-6 w-6" />
            </span>
            <p className="mt-4 font-display text-lg font-bold tracking-wide text-text" style={{ fontVariant: 'small-caps' }}>
              Forge a new hero
            </p>
            <p className="mt-1 max-w-md text-[13px] text-text-muted">Race, class, abilities &amp; story in 5 steps.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <button type="button" onClick={onOpenCreate} className="wow-btn-primary px-4 py-2 text-sm">
                <Plus className="h-4 w-4" />
                New hero
              </button>
              <button type="button" onClick={() => void seedDemoRoster()} className="wow-btn-secondary px-4 py-2 text-sm">
                <Sparkles className="h-4 w-4" />
                Load 4 demo heroes
              </button>
            </div>
          </div>
        ) : shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-text-muted">No heroes match your search.</p>
        ) : layout === 'grid' ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {shown.map((p) => (
              <HeroCard key={p.id} p={p} stats={stats[p.id]} isActive={p.id === activeProfileId} />
            ))}
            <button
              type="button"
              onClick={onOpenCreate}
              className="flex min-h-[290px] flex-col items-center justify-center gap-3 rounded-md border-[1.5px] border-dashed border-border-strong px-6 text-center transition hover:border-accent"
            >
              <span className="flex h-14 w-14 items-center justify-center rounded-full border-[1.5px] border-accent text-accent-text">
                <Plus className="h-6 w-6" />
              </span>
              <span className="font-display text-base font-bold tracking-wide text-text" style={{ fontVariant: 'small-caps' }}>
                Forge a new hero
              </span>
              <span className="text-xs text-text-muted">Race, class, abilities &amp; story in 5 steps</span>
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {shown.map((p) => (
              <HeroRow key={p.id} p={p} stats={stats[p.id]} isActive={p.id === activeProfileId} />
            ))}
          </div>
        )}
      </div>

      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-border bg-surface px-6 py-3 text-xs text-text-muted lg:px-16">
        <span className="inline-flex items-center gap-2.5">
          <span className={`h-2 w-2 rounded-full ${storageOk ? 'bg-success' : 'bg-warning'}`} />
          {storageOk ? 'Saved locally in this browser' : 'Storage unavailable: changes last until you close the tab'}
          {profiles.length > 0 && ` · ${profiles.length} hero${profiles.length === 1 ? '' : 'es'}`}
          {totalBytes > 0 && ` · ${formatBytes(totalBytes)}`}
        </span>
        <button
          type="button"
          onClick={() => void exportFullBackup()}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 hover:bg-surface-2 hover:text-text"
          title="Export every hero and the homebrew library as one .json bundle"
        >
          <Download className="h-3.5 w-3.5" />
          Export bundle
        </button>
      </footer>

      <input
        ref={heroInputRef}
        aria-label="Import hero JSON"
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
        ref={bundleInputRef}
        aria-label="Restore Backup JSON"
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void restoreFullBackup(file);
          e.target.value = '';
        }}
      />
    </div>
  );
}
