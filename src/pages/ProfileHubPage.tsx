import { useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Edit3,
  FolderOpen,
  Lock,
  Palette,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { CrestImage } from '../themes/FallbackEmblems.js';
import {
  FACTION_CREST_PATHS,
  getClassCrestRelPath,
  getRaceCrestRelPath,
  getSpecIconRelPath,
  resolveImageUrl,
} from '../themes/assetResolver.js';
import { getThemeMeta } from '../themes/themeRegistry.js';
import { useProfileStore } from '../store/useProfileStore.js';
import { useHomebrewStore } from '../store/useHomebrewStore.js';

export function ProfileHub({ onOpenCreate }: { onOpenCreate: () => void }) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const hbInputRef = useRef<HTMLInputElement>(null);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const profiles = useProfileStore((s) => s.profiles);
  const activeProfileId = useProfileStore((s) => s.activeProfileId);
  const storageInfo = useProfileStore((s) => s.storageInfo);
  const selectProfile = useProfileStore((s) => s.selectProfile);
  const seedDemoRoster = useProfileStore((s) => s.seedDemoRoster);
  const duplicateProfile = useProfileStore((s) => s.duplicateProfile);
  const renameProfile = useProfileStore((s) => s.renameProfile);
  const deleteProfile = useProfileStore((s) => s.deleteProfile);
  const exportProfile = useProfileStore((s) => s.exportProfile);
  const importProfile = useProfileStore((s) => s.importProfile);
  const setView = useProfileStore((s) => s.setView);
  const exportHomebrew = useHomebrewStore((s) => s.exportPack);
  const importHomebrew = useHomebrewStore((s) => s.importPack);

  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-6">
      <div className="sheet-paper modal-faction-frame relative flex flex-wrap items-center justify-between gap-4 overflow-hidden rounded-xl p-6 sm:p-7">
        <div className="space-y-1.5">
          <div className="wow-header-plaque inline-flex items-center rounded">
            <h2 className="font-sheet-serif text-xl font-bold uppercase tracking-wide text-inherit">
              Character Roster &amp; Profile Hub
            </h2>
          </div>
          <p className="text-xs text-ink-secondary">
            Each hero is saved locally in your browser with its theme preference ({storageInfo.mode}). Use Save Backup (.json) for portable copies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setView('gallery')}
            className="wow-btn-secondary inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition"
          >
            <Palette className="h-3.5 w-3.5 text-current" />
            <span>Theme Gallery</span>
          </button>
          <button
            type="button"
            onClick={() => void seedDemoRoster()}
            className="wow-btn-secondary inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition"
          >
            <Sparkles className="h-3.5 w-3.5 text-current" />
            <span>Load 4 Demo Heroes</span>
          </button>
          <button
            type="button"
            onClick={handleImportClick}
            className="wow-btn-secondary inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition"
          >
            <Upload className="h-3.5 w-3.5 text-current" />
            <span>Import Hero</span>
          </button>
          <button
            type="button"
            onClick={() => void exportHomebrew()}
            className="wow-btn-secondary inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition"
            title="Export shared Campaign Homebrew Library (.json)"
          >
            <Download className="h-3.5 w-3.5 text-current" />
            <span>Export Homebrew</span>
          </button>
          <button
            type="button"
            onClick={() => hbInputRef.current?.click()}
            className="wow-btn-secondary inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-semibold transition"
            title="Import shared Campaign Homebrew Library (.json)"
          >
            <Upload className="h-3.5 w-3.5 text-current" />
            <span>Import Homebrew</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreate}
            className="wow-btn-primary inline-flex items-center gap-1.5 rounded px-4 py-1.5 text-xs font-bold transition"
          >
            <Plus className="h-3.5 w-3.5 text-current" />
            <span>New Hero Wizard</span>
          </button>
          <input
            ref={hbInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importHomebrew(file);
              e.target.value = '';
            }}
          />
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
        </div>
      </div>

      {profiles.length === 0 ? (
        <div className="sheet-paper rounded-xl p-12 text-center">
          <p className="font-sheet-serif text-lg font-bold uppercase tracking-wide text-ink">
            No Champions Saved Yet
          </p>
          <p className="mt-1 text-sm text-ink-secondary">
            Launch the 5-step Guided Character Builder, import a JSON profile, or load 4 pre-built Warcraft heroes to start playing.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => void seedDemoRoster()}
              className="wow-btn-secondary rounded border border-border-strong bg-surface px-4 py-2 text-xs font-bold text-ink hover:bg-elevated"
            >
              Load 4 Demo Heroes
            </button>
            <button
              type="button"
              onClick={onOpenCreate}
              className="wow-btn-primary rounded bg-accent px-4 py-2 text-xs font-bold text-on-accent hover:opacity-90"
            >
              Launch New Hero Wizard
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {profiles.map((p) => {
            const isActive = p.id === activeProfileId;
            const raceCrest = getRaceCrestRelPath(p.raceId, p.subraceId, p.specialHeritageId);
            const classCrest = getClassCrestRelPath(p.primaryClassId);
            const specIcon = getSpecIconRelPath(p.primarySpecId, p.primaryClassId);
            const factionCrest = FACTION_CREST_PATHS[p.faction];
            const themeMeta = getThemeMeta(p.themePreference.themeId);

            return (
              <div
                key={p.id}
                className={`sheet-paper flex flex-col justify-between overflow-hidden rounded-lg transition ${
                  isActive ? 'ring-2 ring-banner-trim' : ''
                }`}
              >
                <div>
                  {/* Banner Strip */}
                  <div className="flex items-center justify-between gap-2 border-b-2 border-banner-trim bg-banner px-3.5 py-2.5 text-banner-ink">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded border border-banner-trim bg-chrome p-0.5">
                        <CrestImage
                          relPath={raceCrest}
                          fallbackKey={p.raceId === 'blood_elf' ? 'blood_elf' : p.raceId === 'dracthyr' ? 'evoker' : 'default'}
                          alt={p.raceId}
                          className="h-8 w-8 object-contain"
                        />
                        {specIcon && (
                          <img
                            src={resolveImageUrl(specIcon)}
                            alt={p.primarySpecId ?? p.primaryClassId}
                            className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full border border-banner-trim bg-chrome object-cover"
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        {renamingId === p.id ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="text"
                              value={renameText}
                              onChange={(e) => setRenameText(e.target.value)}
                              className="w-36 rounded border border-banner-trim bg-surface px-2 py-0.5 text-xs font-semibold text-ink focus:outline-none"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => {
                                void renameProfile(p.id, renameText);
                                setRenamingId(null);
                              }}
                              className="rounded p-1 text-banner-trim hover:opacity-80"
                              title="Save name"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingId(null)}
                              className="rounded p-1 opacity-75 hover:opacity-100"
                              title="Cancel"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <h3 className="font-sheet-serif truncate text-sm font-bold uppercase tracking-wide">
                            {p.name}
                          </h3>
                        )}
                        <p className="truncate text-[11px] opacity-85">
                          Level {p.totalLevel} {p.raceId.replace(/_/g, ' ')} {p.primaryClassId.replace(/_/g, ' ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {factionCrest && (
                        <CrestImage relPath={factionCrest} fallbackKey="neutral" alt={p.faction} className="h-5 w-5 object-contain" />
                      )}
                      <CrestImage
                        relPath={classCrest}
                        fallbackKey={p.primaryClassId === 'evoker' ? 'evoker' : 'default'}
                        alt={p.primaryClassId}
                        className="h-5 w-5 object-contain"
                      />
                    </div>
                  </div>

                  {/* Metadata */}
                  <div className="flex flex-wrap items-center gap-1.5 px-3.5 py-3 text-[11px]">
                    <span className="rounded border border-border-subtle bg-surface px-2 py-0.5 font-semibold capitalize text-ink-secondary">
                      {p.faction}
                    </span>
                    {p.subraceId && (
                      <span className="rounded border border-border-subtle bg-surface px-2 py-0.5 capitalize text-ink-muted">
                        {p.subraceId.replace(/_/g, ' ')}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 rounded bg-accent-soft px-2 py-0.5 font-semibold text-accent">
                      {p.themePreference.mode === 'auto' ? <Sparkles className="h-2.5 w-2.5" /> : <Lock className="h-2.5 w-2.5" />}
                      {themeMeta.name}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-border-subtle bg-elevated px-3.5 py-2">
                  <button
                    type="button"
                    onClick={() => void selectProfile(p.id, 'character')}
                    className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-bold transition ${
                      isActive
                        ? 'wow-btn-primary bg-accent text-on-accent'
                        : 'wow-btn-secondary border border-border-strong bg-surface text-ink hover:bg-inset'
                    }`}
                  >
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>{isActive ? 'Open Sheet' : 'Load & Play'}</span>
                  </button>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingId(p.id);
                        setRenameText(p.name);
                      }}
                      className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-ink"
                      title="Rename"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void duplicateProfile(p.id)}
                      className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-ink"
                      title="Duplicate"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void exportProfile(p.id)}
                      className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-ink"
                      title="Export JSON"
                    >
                      <Download className="h-3.5 w-3.5" />
                    </button>
                    {confirmDeleteId === p.id ? (
                      <button
                        type="button"
                        onClick={() => {
                          void deleteProfile(p.id);
                          setConfirmDeleteId(null);
                        }}
                        className="rounded border border-danger bg-surface px-2 py-0.5 text-[11px] font-bold text-danger hover:bg-elevated"
                      >
                        Confirm
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(p.id)}
                        className="rounded p-1.5 text-ink-muted hover:bg-surface hover:text-danger"
                        title="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="rounded-lg border border-chrome-border bg-chrome px-4 py-2 text-xs text-chrome-muted">
        <span className="font-semibold text-chrome-ink">Offline Storage Mode:</span> {storageInfo.profilesDir}
      </div>
    </div>
  );
}
