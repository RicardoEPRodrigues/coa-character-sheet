import { useEffect, useRef, useState } from 'react';
import { Edit3, ImagePlus, Plus, RotateCcw, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { ABILITIES, type AllyOrganizationEntry, type CharacterState } from '../../types/index.js';
import { COMPANIONS_DATA, lookupRuleEntry } from '../../engine/index.js';
import { compressImageFile } from '../../services/imageUtils.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { ALLY_SYMBOL_GALLERY, getRaceCrestRelPath } from '../../themes/assetResolver.js';
import { formatSigned } from '../../components/shared/sheetUtils.js';
import { RuleTrigger } from '../../components/compendium/RuleTooltip.js';
import { BannerCornerFiligree, GrimoireSectionHeader, SheetPaperFrame, WowBannerFiligree, WowIconSlot } from '../../components/sheet/SheetOrnaments.js';

const ROLE_TAG_PRESETS = ['Ally', 'Organization', 'Guild', 'Order', 'Contact', 'Patron', 'Rival'] as const;

function AllyOrgModal({
  open,
  initialEntry,
  onClose,
  onSave,
}: {
  open: boolean;
  initialEntry?: AllyOrganizationEntry | null;
  onClose: () => void;
  onSave: (entry: AllyOrganizationEntry) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [roleTag, setRoleTag] = useState('Ally');
  const [description, setDescription] = useState('');
  const [symbolRelPath, setSymbolRelPath] = useState<string | undefined>(ALLY_SYMBOL_GALLERY[0]?.relPath);
  const [imageDataUrl, setImageDataUrl] = useState<string | undefined>(undefined);
  const [symbolQuery, setSymbolQuery] = useState('');
  const [imageMode, setImageMode] = useState<'crest' | 'upload'>('crest');
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initialEntry) {
      setName(initialEntry.name);
      setRoleTag(initialEntry.roleTag || 'Ally');
      setDescription(initialEntry.description || '');
      setSymbolRelPath(initialEntry.symbolRelPath ?? ALLY_SYMBOL_GALLERY[0]?.relPath);
      setImageDataUrl(initialEntry.imageDataUrl);
      setImageMode(initialEntry.imageDataUrl ? 'upload' : 'crest');
    } else {
      setName('');
      setRoleTag('Ally');
      setDescription('');
      setSymbolRelPath(ALLY_SYMBOL_GALLERY[0]?.relPath);
      setImageDataUrl(undefined);
      setImageMode('crest');
    }
    setSymbolQuery('');
    setUploadError(null);
  }, [open, initialEntry]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const filteredSymbols = ALLY_SYMBOL_GALLERY.filter((s) => {
    if (!symbolQuery.trim()) return true;
    const q = symbolQuery.toLowerCase();
    return s.label.toLowerCase().includes(q) || s.category.toLowerCase().includes(q);
  });

  const handleUploadFile = async (file: File) => {
    setUploadError(null);
    try {
      const compressed = await compressImageFile(file, { maxDimension: 256, quality: 0.82 });
      setImageDataUrl(compressed);
      setImageMode('upload');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Could not process uploaded image.');
    }
  };

  const handleSubmit = () => {
    if (!name.trim()) return;
    onSave({
      id: initialEntry?.id ?? `ally_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim(),
      roleTag: roleTag.trim() || 'Ally',
      description: description.trim(),
      ...(imageMode === 'upload' && imageDataUrl
        ? { imageDataUrl }
        : { symbolRelPath: symbolRelPath || ALLY_SYMBOL_GALLERY[0]?.relPath }),
    });
    onClose();
  };

  return (
    <div
      data-hoa-modal="true"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sheet-paper modal-faction-frame flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl"
      >
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-4 py-2.5 text-chrome-ink">
          <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
            {initialEntry ? 'Edit Ally / Organization Entry' : 'Add Ally or Organization'}
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-ink-muted">Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Argent Crusade, Lady Jaina Proudmoore..."
                className="wow-input w-full rounded border border-border-strong bg-surface px-2.5 py-1.5 text-sm font-bold text-ink"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-ink-muted">Role / Tag</label>
              <input
                type="text"
                value={roleTag}
                onChange={(e) => setRoleTag(e.target.value)}
                placeholder="Ally, Organization, Guild..."
                className="wow-input w-full rounded border border-border-strong bg-surface px-2.5 py-1.5 text-sm font-semibold text-ink"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-bold uppercase text-ink-muted">Quick Tag:</span>
            {ROLE_TAG_PRESETS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => setRoleTag(tag)}
                className={`rounded border px-2 py-0.5 text-xs font-bold transition ${
                  roleTag === tag
                    ? 'border-border-strong bg-accent text-on-accent'
                    : 'border-border-subtle bg-canvas text-ink-secondary hover:text-ink'
                }`}
              >
                {tag}
              </button>
            ))}
          </div>

          {/* Image / Crest Picker */}
          <div className="space-y-2 rounded-lg border border-border-subtle bg-elevated p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase text-ink-muted">Symbol / Portrait</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setImageMode('crest')}
                  className={`rounded px-2.5 py-1 text-xs font-bold ${
                    imageMode === 'crest' ? 'bg-accent text-on-accent' : 'bg-surface text-ink-secondary'
                  }`}
                >
                  Pick Azeroth Crest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setImageMode('upload');
                    fileRef.current?.click();
                  }}
                  className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-bold ${
                    imageMode === 'upload' ? 'bg-accent text-on-accent' : 'bg-surface text-ink-secondary'
                  }`}
                >
                  <Upload className="h-3 w-3" /> Upload Custom Image
                </button>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleUploadFile(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            {imageMode === 'upload' ? (
              <div className="flex items-center gap-3 rounded border border-border-subtle bg-canvas p-2.5">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-border-strong bg-surface">
                  {imageDataUrl ? (
                    <img src={imageDataUrl} alt="Preview" className="h-full w-full object-cover" />
                  ) : (
                    <ImagePlus className="h-6 w-6 text-ink-muted" />
                  )}
                </div>
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="rounded border border-border-strong bg-elevated px-2.5 py-1 text-xs font-bold text-ink"
                  >
                    Choose Image File...
                  </button>
                  {imageDataUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setImageDataUrl(undefined);
                        setImageMode('crest');
                      }}
                      className="ml-2 text-xs font-semibold text-danger hover:underline"
                    >
                      Clear Upload
                    </button>
                  )}
                  <p className="text-xs text-ink-muted">Auto-resized to max 256px WebP/JPEG for compact local storage.</p>
                  {uploadError && <p className="text-xs font-semibold text-danger">{uploadError}</p>}
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <input
                  type="text"
                  value={symbolQuery}
                  onChange={(e) => setSymbolQuery(e.target.value)}
                  placeholder="Filter Azeroth crests & emblems (e.g. Argent, Horde, Night Elf, Mage)..."
                  className="wow-input w-full rounded border border-border-subtle bg-surface px-2.5 py-1 text-sm text-ink"
                />
                <div className="grid max-h-40 grid-cols-3 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-4">
                  {filteredSymbols.map((sym) => {
                    const active = symbolRelPath === sym.relPath;
                    return (
                      <button
                        key={sym.id}
                        type="button"
                        onClick={() => setSymbolRelPath(sym.relPath)}
                        className={`flex items-center gap-1.5 rounded border px-2 py-1.5 text-left transition ${
                          active
                            ? 'border-border-strong bg-accent-soft ring-1 ring-accent'
                            : 'border-border-subtle bg-surface hover:border-border-strong'
                        }`}
                      >
                        <CrestImage relPath={sym.relPath} fallbackKey="neutral" alt={sym.label} className="h-6 w-6 shrink-0 object-contain" />
                        <span className="truncate text-xs font-semibold text-ink">{sym.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-ink-muted">Notes / Description</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Standing, bond, shared quests, or contact notes..."
              className="w-full rounded border border-border-subtle bg-surface p-2.5 text-sm text-ink"
            />
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-border-subtle bg-elevated px-4 py-2.5 text-xs">
          <button type="button" onClick={onClose} className="wow-btn-secondary rounded px-3 py-1.5 font-bold">
            Cancel
          </button>
          <button
            type="button"
            disabled={!name.trim()}
            onClick={handleSubmit}
            className="wow-btn-primary inline-flex items-center gap-1 rounded px-4 py-1.5 font-bold"
          >
            <Sparkles className="h-3.5 w-3.5" /> {initialEntry ? 'Save Changes' : 'Add Entry'}
          </button>
        </div>
      </div>
    </div>
  );
}

export function SheetPageBio({
  character,
  onUpdate,
}: {
  character: CharacterState;
  onUpdate: (updater: (prev: CharacterState) => CharacterState) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [companionToAdd, setCompanionToAdd] = useState(COMPANIONS_DATA[0]?.id ?? '');
  const [allyModalOpen, setAllyModalOpen] = useState(false);
  const [editingAlly, setEditingAlly] = useState<AllyOrganizationEntry | null>(null);

  const raceCrest = getRaceCrestRelPath(
    character.raceId,
    character.subraceId,
    character.specialHeritageId
  );

  const handlePortraitUpload = async (file: File) => {
    try {
      const compressed = await compressImageFile(file, { maxDimension: 512, quality: 0.82 });
      onUpdate((prev) => ({ ...prev, portraitDataUrl: compressed }));
    } catch (err) {
      useProfileStore.setState({
        error: err instanceof Error ? err.message : 'Could not process uploaded portrait.',
      });
    }
  };

  const selectedCompanions = (character.activeCompanionIds ?? [])
    .map((id) => COMPANIONS_DATA.find((c) => c.id === id))
    .filter((c): c is NonNullable<typeof c> => Boolean(c));

  const allyEntries = character.allyEntries ?? [];

  const handleSaveAllyEntry = (entry: AllyOrganizationEntry) => {
    onUpdate((prev) => {
      const list = prev.allyEntries ?? [];
      const exists = list.some((x) => x.id === entry.id);
      return {
        ...prev,
        allyEntries: exists ? list.map((x) => (x.id === entry.id ? entry : x)) : [...list, entry],
      };
    });
  };

  return (
    <SheetPaperFrame
      raceCrestRelPath={raceCrest}
      fallbackKey={
        character.raceId === 'blood_elf'
          ? 'blood_elf'
          : character.raceId === 'dracthyr'
            ? 'evoker'
            : 'default'
      }
      modals={
        <AllyOrgModal
          open={allyModalOpen}
          initialEntry={editingAlly}
          onClose={() => setAllyModalOpen(false)}
          onSave={handleSaveAllyEntry}
        />
      }
    >
      {/* Header Strip */}
      <div className="sheet-header-grid">
        <div className="relative flex flex-col justify-center overflow-hidden rounded-lg border-2 border-ornament bg-banner px-4 py-3 text-banner-ink shadow-md">
          <BannerCornerFiligree />
          <WowBannerFiligree />
          <div className="relative z-10 rounded border border-ornament/60 px-3 py-2">
            <div className="wow-text-shadow flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-banner-ink/90">
              <span className="inline-block h-2 w-2 rounded-full bg-jewel ring-1 ring-ornament" />
              <span>PAGE 4 · BIO, ORGANIZATIONS &amp; COMPANIONS</span>
            </div>
            <div className="font-sheet-serif wow-text-shadow mt-0.5 text-2xl font-bold uppercase tracking-wide">
              {character.name || 'CHARACTER NAME'}
            </div>
          </div>
        </div>

        {/* 6 Appearance Metadata Fields */}
        <div className="sheet-card rounded-lg p-3.5">
          <div className="grid grid-cols-3 gap-x-4 gap-y-2.5">
            {(
              [
                { key: 'age', label: 'AGE' },
                { key: 'height', label: 'HEIGHT' },
                { key: 'weight', label: 'WEIGHT' },
                { key: 'eyes', label: 'EYES' },
                { key: 'skin', label: 'SKIN' },
                { key: 'hair', label: 'HAIR' },
              ] as const
            ).map((f) => (
              <div key={f.key} className="border-b border-border-subtle pb-1">
                <input
                  type="text"
                  value={character[f.key]}
                  onChange={(e) => onUpdate((prev) => ({ ...prev, [f.key]: e.target.value }))}
                  placeholder="—"
                  className="w-full bg-transparent text-[15px] font-bold text-ink focus:outline-none"
                />
                <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">{f.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* 3-Column Body */}
      <div className="sheet-bio-grid">
        {/* Left: Portrait + Backstory */}
        <div className="space-y-3.5">
          <div className="sheet-card space-y-2.5 rounded-xl p-3.5">
            <GrimoireSectionHeader
              title="CHARACTER APPEARANCE"
              icon="portrait"
              align="split"
              rightSlot={
                <div className="no-print flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="wow-btn-secondary inline-flex items-center gap-1 rounded border border-border-strong bg-elevated px-2.5 py-1 text-[13px] font-bold text-ink"
                  >
                    <ImagePlus className="h-3.5 w-3.5" /> Portrait
                  </button>
                  {character.portraitDataUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdate((prev) => ({ ...prev, portraitDataUrl: undefined }))}
                      className="rounded p-1 text-ink-muted hover:text-danger"
                      title="Reset Portrait"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              }
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePortraitUpload(file);
                e.target.value = '';
              }}
            />

            <div className="flex h-56 items-center justify-center overflow-hidden rounded-md border border-border-subtle bg-canvas">
              {character.portraitDataUrl ? (
                <img
                  src={character.portraitDataUrl}
                  alt={character.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center gap-2 text-center">
                  <CrestImage
                    relPath={raceCrest}
                    fallbackKey={character.raceId === 'blood_elf' ? 'blood_elf' : character.raceId === 'dracthyr' ? 'evoker' : 'default'}
                    alt={character.raceId}
                    className="h-24 w-24 object-contain"
                  />
                  <span className="text-xs text-ink-muted">Click Portrait to upload custom artwork</span>
                </div>
              )}
            </div>
          </div>

          <div className="sheet-card rounded-xl p-3.5">
            <GrimoireSectionHeader title="CHARACTER BACKSTORY" icon="quill" className="mb-2" />
            <textarea
              rows={10}
              value={character.backstory}
              onChange={(e) => onUpdate((prev) => ({ ...prev, backstory: e.target.value }))}
              placeholder="Write your hero's origins across Azeroth..."
              className="w-full resize-y bg-transparent text-sm leading-relaxed text-ink focus:outline-none"
            />
          </div>
        </div>

        {/* Center: Custom Allies & Organizations + Companions */}
        <div className="space-y-3.5">
          <div className="sheet-card space-y-2.5 rounded-xl p-4">
            <GrimoireSectionHeader
              title={`ALLIES & ORGANIZATIONS (${allyEntries.length})`}
              icon="banner"
              align="split"
              variant="ribbon"
              rightSlot={
                <button
                  type="button"
                  onClick={() => {
                    setEditingAlly(null);
                    setAllyModalOpen(true);
                  }}
                  className="no-print wow-btn-primary inline-flex items-center gap-1 rounded bg-accent px-2.5 py-1 text-[13px] font-bold text-on-accent hover:opacity-90"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Entry
                </button>
              }
            />

            {allyEntries.length === 0 ? (
              <div className="space-y-2">
                <p className="text-sm italic text-ink-muted">
                  No allies, guilds, or organizations recorded yet. Click <strong>+ Add Entry</strong> to create one with a custom image or Azeroth crest.
                </p>
                {character.allies.trim() && (
                  <div className="rounded-md border border-border-subtle bg-canvas p-2.5 text-sm text-ink-secondary">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-xs font-bold uppercase text-ink-muted">Legacy Allies Note</span>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            allyEntries: [
                              ...(prev.allyEntries ?? []),
                              {
                                id: `ally_${Date.now()}`,
                                name: prev.factionOrgName?.trim() || 'Notable Allies',
                                roleTag: 'Ally',
                                symbolRelPath: ALLY_SYMBOL_GALLERY[0]?.relPath,
                                description: prev.allies,
                              },
                            ],
                          }))
                        }
                        className="no-print wow-btn-secondary rounded border border-border-strong bg-elevated px-2 py-0.5 text-xs font-bold text-ink"
                      >
                        Convert to Entry
                      </button>
                    </div>
                    <p>{character.allies}</p>
                  </div>
                )}
              </div>
            ) : (
              <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                {allyEntries.map((entry) => (
                  <div key={entry.id} className="flex items-start gap-3 rounded-md border border-border-subtle bg-canvas p-2.5">
                    <WowIconSlot size="lg">
                      {entry.imageDataUrl ? (
                        <img src={entry.imageDataUrl} alt={entry.name} className="h-full w-full rounded-xs object-cover" />
                      ) : (
                        <CrestImage
                          relPath={entry.symbolRelPath ?? ALLY_SYMBOL_GALLERY[0]?.relPath}
                          fallbackKey="neutral"
                          alt={entry.name}
                          className="h-9 w-9 object-contain"
                        />
                      )}
                    </WowIconSlot>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-sheet-serif text-[15px] font-bold text-ink">{entry.name}</span>
                          <span className="rounded bg-accent-soft px-2 py-0.5 text-xs font-bold text-accent">
                            {entry.roleTag}
                          </span>
                        </div>
                        <div className="no-print flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingAlly(entry);
                              setAllyModalOpen(true);
                            }}
                            className="rounded p-1 text-ink-muted hover:bg-surface hover:text-ink"
                            title="Edit entry"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => ({
                                ...prev,
                                allyEntries: (prev.allyEntries ?? []).filter((x) => x.id !== entry.id),
                              }))
                            }
                            className="rounded p-1 text-danger hover:bg-surface"
                            title="Delete entry"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      {entry.description && (
                        <p className="mt-1 whitespace-pre-line text-sm leading-snug text-ink-secondary">
                          {entry.description}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Interactive Companions & Forms with Editable HP */}
          <div className="sheet-card space-y-2.5 rounded-xl p-3.5">
            <GrimoireSectionHeader
              title="COMPANIONS, PETS & FORMS"
              icon="shield"
              align="split"
              rightSlot={
                <div className="no-print flex items-center gap-1.5">
                  <select
                    value={companionToAdd}
                    onChange={(e) => setCompanionToAdd(e.target.value)}
                    className="wow-input max-w-48 rounded border border-border-subtle bg-canvas px-2 py-1 text-sm text-ink"
                  >
                    {COMPANIONS_DATA.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => {
                        const list = prev.activeCompanionIds ?? [];
                        if (list.includes(companionToAdd)) return prev;
                        return {
                          ...prev,
                          activeCompanionIds: [...list, companionToAdd],
                          companionStates: {
                            ...(prev.companionStates ?? {}),
                            [companionToAdd]: prev.companionStates?.[companionToAdd] ?? {
                              currentHp: 20,
                              maxHp: 20,
                            },
                          },
                        };
                      })
                    }
                    className="wow-btn-primary inline-flex items-center gap-1 rounded bg-accent px-2.5 py-1 text-[13px] font-bold text-on-accent"
                  >
                    <Plus className="h-3.5 w-3.5" /> Pin
                  </button>
                </div>
              }
            />

            {selectedCompanions.length === 0 ? (
              <p className="text-sm text-ink-muted">
                Pin a Hunter Beast, Druid Spirit Shape, Frostwolf, Warlock Demon, or DK Undead Minion stat block here.
              </p>
            ) : (
              <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {selectedCompanions.map((comp) => {
                  const st = character.companionStates?.[comp.id] ?? { currentHp: 20, maxHp: 20 };
                  return (
                    <div key={comp.id} className="space-y-2 rounded-md border border-border-subtle bg-canvas p-2.5 text-sm">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <RuleTrigger entry={lookupRuleEntry('companion', comp.id)}>
                            <div className="font-bold text-ink hover:text-accent">{comp.name}</div>
                          </RuleTrigger>
                          <div className="text-xs italic text-ink-muted">
                            {comp.size} {comp.creatureType} · AC {comp.acFormula} · HP {comp.hpFormula} · {comp.speedText}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              activeCompanionIds: (prev.activeCompanionIds ?? []).filter((id) => id !== comp.id),
                            }))
                          }
                          className="no-print text-danger hover:opacity-80"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>

                      {/* Editable Companion HP */}
                      <div className="flex items-center gap-2 rounded bg-surface px-2.5 py-1.5 text-[13px]">
                        <span className="font-bold text-ink">Current / Max HP:</span>
                        <input
                          type="number"
                          min={0}
                          value={st.currentHp}
                          onChange={(e) => {
                            const val = Math.max(0, Number(e.target.value) || 0);
                            onUpdate((prev) => ({
                              ...prev,
                              companionStates: {
                                ...(prev.companionStates ?? {}),
                                [comp.id]: { ...st, currentHp: val },
                              },
                            }));
                          }}
                          className="w-14 rounded border border-border-subtle bg-canvas text-center font-bold text-ink"
                        />
                        <span>/</span>
                        <input
                          type="number"
                          min={1}
                          value={st.maxHp}
                          onChange={(e) => {
                            const val = Math.max(1, Number(e.target.value) || 1);
                            onUpdate((prev) => ({
                              ...prev,
                              companionStates: {
                                ...(prev.companionStates ?? {}),
                                [comp.id]: { ...st, maxHp: val },
                              },
                            }));
                          }}
                          className="w-14 rounded border border-border-subtle bg-canvas text-center font-bold text-ink"
                        />
                      </div>

                      <div className="grid grid-cols-6 gap-1 text-center text-xs">
                        {ABILITIES.map((ab) => {
                          const val = comp.abilities[ab];
                          return (
                            <div key={ab} className="rounded bg-surface px-1 py-1">
                              <span className="font-bold uppercase text-ink-muted">{ab} </span>
                              <span className="font-bold text-ink">
                                {val} ({formatSigned(Math.floor((val - 10) / 2))})
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      {comp.actions.slice(0, 2).map((act, i) => (
                        <div key={i} className="text-[13px] text-ink-secondary">
                          <strong className="text-ink">{act.name}:</strong> {act.description}
                        </div>
                      ))}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Session Notes & Additional Lore / Treasure */}
        <div className="sheet-bio-right">
          <div className="sheet-card rounded-xl p-3.5">
            <GrimoireSectionHeader title="SESSION NOTES & QUEST LOG" icon="quill" className="mb-2" />
            <textarea
              rows={9}
              value={character.sessionNotes ?? ''}
              onChange={(e) => onUpdate((prev) => ({ ...prev, sessionNotes: e.target.value }))}
              placeholder="Track active quests, NPC names, loot claims, and session recaps..."
              className="w-full resize-y bg-transparent text-sm leading-relaxed text-ink focus:outline-none"
            />
          </div>

          <div className="sheet-card rounded-xl p-3.5">
            <GrimoireSectionHeader title="ADDITIONAL LORE & TREASURE VAULT" icon="star" className="mb-2" />
            <textarea
              rows={9}
              value={character.treasureNotes}
              onChange={(e) => onUpdate((prev) => ({ ...prev, treasureNotes: e.target.value }))}
              placeholder="Titles, bank vault items, mount notes, and campaign boons..."
              className="w-full resize-y bg-transparent text-sm leading-relaxed text-ink focus:outline-none"
            />
          </div>
        </div>
      </div>
    </SheetPaperFrame>
  );
}
