import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  HardDrive,
  Package,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { ProfileSummary } from '../types/index.js';
import { CrestImage } from '../themes/FallbackEmblems.js';
import { getClassCrestRelPath, getRaceCrestRelPath } from '../themes/assetResolver.js';
import { getAutoThemeForCharacter, isRegisteredSheetThemeId } from '../themes/themeRegistry.js';
import { getClassById, getRaceById, getSubraceById } from '../engine/index.js';
import { useProfileStore } from '../store/useProfileStore.js';

function nameplateThemeFor(p: ProfileSummary): string {
  const pref = p.themePreference;
  if (pref?.mode === 'manual' && pref.themeId && isRegisteredSheetThemeId(pref.themeId)) return pref.themeId;
  return getAutoThemeForCharacter(p);
}

function lineageFor(p: ProfileSummary): string {
  const race = getRaceById(p.raceId);
  const sub = getSubraceById(p.raceId, p.subraceId);
  return sub?.name ?? race?.name ?? p.raceId.replace(/_/g, ' ');
}

function HeroCard({ p, isActive }: { p: ProfileSummary; isActive: boolean }) {
  const [renaming, setRenaming] = useState(false);
  const [renameText, setRenameText] = useState(p.name);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const selectProfile = useProfileStore((s) => s.selectProfile);
  const duplicateProfile = useProfileStore((s) => s.duplicateProfile);
  const renameProfile = useProfileStore((s) => s.renameProfile);
  const deleteProfile = useProfileStore((s) => s.deleteProfile);
  const exportProfile = useProfileStore((s) => s.exportProfile);

  const cls = getClassById(p.primaryClassId);
  const spec = cls?.specializations.find((s) => s.id === p.primarySpecId);
  const raceCrest = getRaceCrestRelPath(p.raceId, p.subraceId, p.specialHeritageId);
  const classCrest = getClassCrestRelPath(p.primaryClassId);

  const iconBtn = 'rounded-md p-1.5 text-ink-muted transition hover:bg-elevated hover:text-ink';

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-lg border bg-surface transition hover:border-border-strong ${
        isActive ? 'border-accent' : 'border-border-subtle'
      }`}
    >
      <button
        type="button"
        data-theme={nameplateThemeFor(p)}
        onClick={() => void selectProfile(p.id, 'character')}
        className="nameplate flex items-center gap-3 rounded-none border-x-0 px-4 py-4 text-left"
        title={`Open ${p.name}`}
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 border-race-trim bg-black/20">
          <CrestImage
            relPath={raceCrest}
            fallbackKey={p.raceId === 'blood_elf' ? 'blood_elf' : p.raceId === 'dracthyr' ? 'evoker' : 'default'}
            alt=""
            className="h-9 w-9 object-contain"
          />
        </span>
        <span className="min-w-0 flex-1">
          <span className="nameplate-name block truncate text-lg">{p.name}</span>
          <span className="nameplate-lineage mt-1 flex items-center gap-2">
            <span className="nameplate-gem h-1.5 w-1.5" />
            <span className="truncate">{lineageFor(p)}</span>
          </span>
        </span>
      </button>

      <div className="flex flex-1 items-center gap-3 px-4 py-3">
        <CrestImage
          relPath={classCrest}
          fallbackKey={p.primaryClassId === 'evoker' ? 'evoker' : 'default'}
          alt=""
          className="h-8 w-8 shrink-0 object-contain"
        />
        <div className="min-w-0 flex-1">
          {renaming ? (
            <form
              className="flex items-center gap-1"
              onSubmit={(e) => {
                e.preventDefault();
                void renameProfile(p.id, renameText);
                setRenaming(false);
              }}
            >
              <input
                type="text"
                value={renameText}
                onChange={(e) => setRenameText(e.target.value)}
                className="wow-input w-full px-2 py-1 text-sm"
                aria-label="Hero name"
                autoFocus
              />
              <button type="submit" className={iconBtn} title="Save name">
                <Check className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => setRenaming(false)} className={iconBtn} title="Cancel">
                <X className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <>
              <div className="text-sm font-semibold text-ink">
                Level {p.totalLevel} {cls?.name ?? p.primaryClassId.replace(/_/g, ' ')}
              </div>
              <div className="truncate text-xs capitalize text-ink-muted">
                {spec?.name ? `${spec.name} · ` : ''}
                {p.faction}
              </div>
            </>
          )}
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-border-subtle px-3 py-2">
        <button
          type="button"
          onClick={() => void selectProfile(p.id, 'character')}
          className={`${isActive ? 'wow-btn-primary' : 'wow-btn-secondary'} px-3 py-1.5 text-xs`}
        >
          {isActive ? 'Continue' : 'Open sheet'}
        </button>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => {
              setRenameText(p.name);
              setRenaming(true);
            }}
            className={iconBtn}
            title="Rename"
            aria-label={`Rename ${p.name}`}
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => void duplicateProfile(p.id)} className={iconBtn} title="Duplicate" aria-label={`Duplicate ${p.name}`}>
            <Copy className="h-4 w-4" />
          </button>
          <button type="button" onClick={() => void exportProfile(p.id)} className={iconBtn} title="Export hero (.json)" aria-label={`Export ${p.name}`}>
            <Download className="h-4 w-4" />
          </button>
          {confirmDelete ? (
            <span className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  void deleteProfile(p.id);
                  setConfirmDelete(false);
                }}
                className="rounded-md border border-danger px-2 py-1 text-xs font-semibold text-danger hover:bg-elevated"
              >
                Delete
              </button>
              <button type="button" onClick={() => setConfirmDelete(false)} className={iconBtn} title="Cancel">
                <X className="h-4 w-4" />
              </button>
            </span>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="rounded-md p-1.5 text-ink-muted transition hover:bg-elevated hover:text-danger"
              title="Delete"
              aria-label={`Delete ${p.name}`}
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}

export function ProfileHub({ onOpenCreate }: { onOpenCreate: () => void }) {
  const heroInputRef = useRef<HTMLInputElement>(null);
  const bundleInputRef = useRef<HTMLInputElement>(null);

  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const storageInfo = useProfileStore((s) => s.storageInfo);
  const seedDemoRoster = useProfileStore((s) => s.seedDemoRoster);
  const importProfile = useProfileStore((s) => s.importProfile);
  const exportFullBackup = useProfileStore((s) => s.exportFullBackup);
  const restoreFullBackup = useProfileStore((s) => s.restoreFullBackup);

  const storageOk = storageInfo.mode === 'browser-localStorage';

  return (
    <div className="mx-auto flex min-h-full max-w-6xl flex-col gap-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-ink">Your heroes</h1>
          <p className="mt-1 text-sm text-ink-muted">
            {profiles.length === 0
              ? 'Create a hero, or import one you exported earlier.'
              : `${profiles.length} hero${profiles.length === 1 ? '' : 'es'} saved on this device.`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => heroInputRef.current?.click()} className="wow-btn-secondary px-3 py-2 text-sm">
            <Upload className="h-4 w-4" />
            Import hero
          </button>
          <button
            type="button"
            onClick={() => bundleInputRef.current?.click()}
            className="wow-btn-secondary px-3 py-2 text-sm"
            title="Import a bundle of heroes and homebrew (.json backup)"
          >
            <Package className="h-4 w-4" />
            Import bundle
          </button>
          <button type="button" onClick={onOpenCreate} className="wow-btn-primary px-4 py-2 text-sm">
            <Plus className="h-4 w-4" />
            New hero
          </button>
        </div>
      </div>

      {profiles.length === 0 ? (
        <div className="flex flex-col items-center rounded-lg border border-dashed border-border-strong bg-surface px-6 py-14 text-center">
          <p className="font-display text-lg font-bold tracking-wide text-ink">No heroes yet</p>
          <p className="mt-1 max-w-md text-sm text-ink-muted">
            The guided builder walks you through race, class, ability scores and gear in five steps.
          </p>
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
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {profiles.map((p) => (
            <HeroCard key={p.id} p={p} isActive={p.id === activeProfileId} />
          ))}
          <button
            type="button"
            onClick={onOpenCreate}
            className="flex min-h-48 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border-strong text-ink-muted transition hover:border-accent hover:text-ink"
          >
            <Plus className="h-6 w-6" />
            <span className="text-sm font-semibold">New hero</span>
          </button>
        </div>
      )}

      <footer className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4 text-xs text-ink-muted">
        <span className="inline-flex items-center gap-2">
          <HardDrive className="h-3.5 w-3.5" />
          <span className={`h-2 w-2 rounded-full ${storageOk ? 'bg-success' : 'bg-warning'}`} />
          {storageOk ? 'Saved in this browser' : 'Storage unavailable: changes last until you close the tab'}
        </span>
        <button
          type="button"
          onClick={() => void exportFullBackup()}
          className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 font-semibold text-ink-secondary transition hover:bg-elevated hover:text-ink"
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
