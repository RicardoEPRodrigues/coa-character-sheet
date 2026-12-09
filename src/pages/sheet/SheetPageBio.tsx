import { useEffect, useRef, useState } from 'react';
import { Check, Edit3, ImagePlus, NotebookPen, PawPrint, Pencil, Plus, RotateCcw, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { ABILITIES, type AllyOrganizationEntry, type CharacterState, type QuestLogEntry } from '../../types/index.js';
import { COMPANIONS_DATA, lookupRuleEntry } from '../../engine/index.js';
import { compressImageFile } from '../../services/imageUtils.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { ALLY_SYMBOL_GALLERY } from '../../themes/assetResolver.js';
import { formatSigned } from '../../components/shared/sheetUtils.js';
import { RuleTrigger } from '../../components/compendium/RuleTooltip.js';
import { GrimoireSectionHeader, SheetPaperFrame } from '../../components/sheet/SheetOrnaments.js';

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
  const [companionPickerOpen, setCompanionPickerOpen] = useState(false);
  const [allyModalOpen, setAllyModalOpen] = useState(false);
  const [editingAlly, setEditingAlly] = useState<AllyOrganizationEntry | null>(null);
  const [questDraft, setQuestDraft] = useState('');
  const [questKind, setQuestKind] = useState<QuestLogEntry['kind']>('quest');
  const [editingQuestId, setEditingQuestId] = useState<string | null>(null);
  const [tagDraft, setTagDraft] = useState('');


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
  const questLog = Array.isArray(character.questLog) ? character.questLog : [];
  const tags = Array.isArray(character.appearanceTags) ? character.appearanceTags : [];

  const handleSaveAllyEntry = (entry: AllyOrganizationEntry) => {
    onUpdate((prev) => {
      const list = prev.allyEntries ?? [];
      const exists = list.some((x) => x.id === entry.id);
      return { ...prev, allyEntries: exists ? list.map((x) => (x.id === entry.id ? entry : x)) : [...list, entry] };
    });
  };

  const updateQuest = (id: string, patch: Partial<QuestLogEntry>) =>
    onUpdate((prev) => ({
      ...prev,
      questLog: (prev.questLog ?? []).map((q) => (q.id === id ? { ...q, ...patch } : q)),
    }));

  const addQuest = () => {
    const title = questDraft.trim();
    if (!title) return;
    const entry: QuestLogEntry = {
      id: `quest_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      kind: questKind,
      title,
      meta: questKind === 'note' ? new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '',
    };
    onUpdate((prev) => ({ ...prev, questLog: [entry, ...(prev.questLog ?? [])] }));
    setQuestDraft('');
    setEditingQuestId(entry.id);
  };

  const addTag = () => {
    const t = tagDraft.trim();
    if (!t || tags.includes(t)) return;
    onUpdate((prev) => ({ ...prev, appearanceTags: [...(prev.appearanceTags ?? []), t] }));
    setTagDraft('');
  };

  const linkBtn = 'no-print inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline';

  return (
    <SheetPaperFrame
      modals={
        <AllyOrgModal
          open={allyModalOpen}
          initialEntry={editingAlly}
          onClose={() => setAllyModalOpen(false)}
          onSave={handleSaveAllyEntry}
        />
      }
    >
      <div className="sheet-cols sheet-cols-bio">
        {/* ------------------------------------------------ Left: portrait + appearance */}
        <div className="sheet-col">
          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Portrait" />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              aria-label="Upload portrait"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handlePortraitUpload(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex aspect-[34/40] w-full items-center justify-center overflow-hidden rounded-md border-[1.5px] border-race-trim bg-surface-2 p-1"
              title={character.portraitDataUrl ? 'Replace portrait' : 'Upload portrait'}
            >
              {character.portraitDataUrl ? (
                <img src={character.portraitDataUrl} alt={character.name} className="h-full w-full rounded-sm object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-2.5 text-text-muted">
                  <ImagePlus className="h-8 w-8" />
                  <span className="text-xs">Click to upload artwork</span>
                </span>
              )}
            </button>
            <div className="no-print grid grid-cols-2 gap-2.5">
              <button type="button" onClick={() => fileRef.current?.click()} className="topbar-btn h-8 justify-center text-text">
                <Upload className="h-3.5 w-3.5" /> {character.portraitDataUrl ? 'Replace' : 'Upload'}
              </button>
              <button
                type="button"
                disabled={!character.portraitDataUrl}
                onClick={() => onUpdate((prev) => ({ ...prev, portraitDataUrl: undefined }))}
                className="topbar-btn h-8 justify-center text-text disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset
              </button>
            </div>
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Appearance" />
            <div className="grid grid-cols-2 gap-x-2.5 gap-y-3">
              {(
                [
                  { key: 'age', label: 'Age' },
                  { key: 'height', label: 'Height' },
                  { key: 'weight', label: 'Weight' },
                  { key: 'eyes', label: 'Eyes' },
                  { key: 'hair', label: 'Hair' },
                  { key: 'skin', label: 'Skin' },
                ] as const
              ).map((f) => (
                <label key={f.key} className="block">
                  <span className="mb-1 block text-[11px] text-text-muted">{f.label}</span>
                  <input
                    type="text"
                    value={character[f.key]}
                    onChange={(e) => onUpdate((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    placeholder="—"
                    className="wow-input h-9 w-full px-2.5 text-[13px]"
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] text-text-muted">Tags</span>
              {tags.map((t) => (
                <span key={t} className="inline-flex items-center gap-1 rounded-full border border-accent bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent-text">
                  {t}
                  <button
                    type="button"
                    aria-label={`Remove tag ${t}`}
                    onClick={() => onUpdate((prev) => ({ ...prev, appearanceTags: (prev.appearanceTags ?? []).filter((x) => x !== t) }))}
                    className="no-print hover:opacity-70"
                  >
                    <X className="h-2.5 w-2.5" />
                  </button>
                </span>
              ))}
              <input
                type="text"
                value={tagDraft}
                onChange={(e) => setTagDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addTag();
                }}
                onBlur={addTag}
                placeholder="+ tag"
                aria-label="Add tag"
                className="no-print bare-input w-16 px-1.5 py-0.5 text-[11px] text-text placeholder:text-text-muted"
              />
            </div>
          </section>
        </div>

        {/* ------------------------------------------------ Middle: story */}
        <div className="sheet-col">
          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Backstory" />
            <div className="sheet-card p-5">
              <textarea
                rows={8}
                value={character.backstory}
                onChange={(e) => onUpdate((prev) => ({ ...prev, backstory: e.target.value }))}
                placeholder="Write your hero's origins across Azeroth…"
                aria-label="Backstory"
                className="w-full resize-y bg-transparent text-sm leading-relaxed text-text placeholder:text-text-muted focus:outline-none"
              />
            </div>
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Personality" />
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  { key: 'personalityTraits', label: 'Traits' },
                  { key: 'ideals', label: 'Ideals' },
                  { key: 'bonds', label: 'Bonds' },
                  { key: 'flaws', label: 'Flaws' },
                ] as const
              ).map((rp) => (
                <label key={rp.key} className="sheet-card block px-3.5 py-3">
                  <span className="tile-label">{rp.label}</span>
                  <textarea
                    rows={3}
                    value={character[rp.key]}
                    onChange={(e) => onUpdate((prev) => ({ ...prev, [rp.key]: e.target.value }))}
                    placeholder={`Your ${rp.label.toLowerCase()}…`}
                    className="mt-1 w-full resize-y bg-transparent text-[13px] leading-relaxed text-text placeholder:text-text-muted focus:outline-none"
                  />
                </label>
              ))}
            </div>
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Session Notes & Quest Log" />
            <div className="no-print flex items-center gap-2">
              <select
                aria-label="Entry type"
                value={questKind}
                onChange={(e) => setQuestKind(e.target.value as QuestLogEntry['kind'])}
                className="wow-input h-9 px-2 text-[13px]"
              >
                <option value="quest">Quest</option>
                <option value="note">Note</option>
              </select>
              <input
                type="text"
                value={questDraft}
                onChange={(e) => setQuestDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') addQuest();
                }}
                placeholder="Add a session note or quest…"
                aria-label="New session note or quest"
                className="wow-input h-9 min-w-0 flex-1 px-3 text-[13px]"
              />
              <button type="button" onClick={addQuest} className="wow-btn-primary h-9 text-[13px]">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </div>

            <div>
              {questLog.map((q) => {
                const editing = editingQuestId === q.id;
                return (
                  <div key={q.id} className="group flex items-start gap-3 border-b border-border py-3.5">
                    {q.kind === 'quest' ? (
                      <button
                        type="button"
                        aria-label={q.done ? `Mark ${q.title} as open` : `Mark ${q.title} as done`}
                        aria-pressed={Boolean(q.done)}
                        onClick={() => updateQuest(q.id, { done: !q.done })}
                        className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border-[1.5px] ${
                          q.done ? 'border-accent bg-accent text-on-accent' : 'border-border-strong'
                        }`}
                      >
                        {q.done && <Check className="h-3 w-3" />}
                      </button>
                    ) : (
                      <NotebookPen className="mt-0.5 h-[18px] w-[18px] shrink-0 text-text-muted" />
                    )}
                    <div className="min-w-0 flex-1">
                      {editing ? (
                        <div className="space-y-1.5">
                          <input
                            type="text"
                            value={q.title}
                            onChange={(e) => updateQuest(q.id, { title: e.target.value })}
                            aria-label="Title"
                            className="wow-input h-8 w-full px-2 text-[13px] font-semibold"
                          />
                          <input
                            type="text"
                            value={q.meta ?? ''}
                            onChange={(e) => updateQuest(q.id, { meta: e.target.value })}
                            placeholder={q.kind === 'quest' ? 'Location' : 'Date'}
                            aria-label={q.kind === 'quest' ? 'Location' : 'Date'}
                            className="wow-input h-8 w-full px-2 text-xs"
                          />
                          <textarea
                            rows={2}
                            value={q.description ?? ''}
                            onChange={(e) => updateQuest(q.id, { description: e.target.value })}
                            placeholder="Details…"
                            aria-label="Details"
                            className="wow-input w-full px-2 py-1.5 text-xs"
                          />
                          <button type="button" onClick={() => setEditingQuestId(null)} className="wow-btn-secondary text-xs">
                            Done
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className={`text-[13px] font-semibold ${q.done ? 'text-text-muted line-through' : 'text-text'}`}>{q.title}</div>
                          <div className="text-[11px] text-accent-text">
                            {q.kind === 'quest' ? 'Quest' : 'Note'}
                            {q.meta ? ` · ${q.meta}` : ''}
                          </div>
                          {q.description && <p className="mt-0.5 whitespace-pre-line text-xs text-text-muted">{q.description}</p>}
                        </>
                      )}
                    </div>
                    {!editing && (
                      <div className="no-print flex shrink-0 items-center gap-1 opacity-60 group-hover:opacity-100">
                        <button
                          type="button"
                          onClick={() => setEditingQuestId(q.id)}
                          aria-label={`Edit ${q.title}`}
                          className="rounded p-1 text-text-muted hover:text-text"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdate((prev) => ({ ...prev, questLog: (prev.questLog ?? []).filter((x) => x.id !== q.id) }))}
                          aria-label={`Delete ${q.title}`}
                          className="rounded p-1 text-text-muted hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <label className="block">
              <span className="tile-label">Free notes</span>
              <textarea
                rows={4}
                value={character.sessionNotes ?? ''}
                onChange={(e) => onUpdate((prev) => ({ ...prev, sessionNotes: e.target.value }))}
                placeholder="NPC names, loot claims, session recaps…"
                className="mt-1.5 w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-[13px] leading-relaxed text-text placeholder:text-text-muted focus:border-accent focus:outline-none"
              />
            </label>
          </section>
        </div>

        {/* ------------------------------------------------ Right: allies, companions, lore */}
        <div className="sheet-col">
          <section className="space-y-3.5">
            <GrimoireSectionHeader
              title="Allies & Organizations"
              rightSlot={
                <button
                  type="button"
                  onClick={() => {
                    setEditingAlly(null);
                    setAllyModalOpen(true);
                  }}
                  className={linkBtn}
                >
                  <Plus className="h-3 w-3" /> Add
                </button>
              }
            />
            {allyEntries.length === 0 && (
              <div className="space-y-2">
                <p className="text-[13px] text-text-muted">No allies or organizations yet.</p>
                {character.allies.trim() && (
                  <div className="sheet-card p-3 text-[13px] text-text-muted">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="tile-label">Legacy allies note</span>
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
                        className={linkBtn}
                      >
                        Convert to entry
                      </button>
                    </div>
                    <p>{character.allies}</p>
                  </div>
                )}
              </div>
            )}
            {allyEntries.map((entry) => (
              <div key={entry.id} className="group sheet-card flex items-start gap-3 px-3.5 py-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border border-border-strong bg-surface-2">
                  {entry.imageDataUrl ? (
                    <img src={entry.imageDataUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <CrestImage
                      relPath={entry.symbolRelPath ?? ALLY_SYMBOL_GALLERY[0]?.relPath}
                      fallbackKey="neutral"
                      alt=""
                      className="h-6 w-6 object-contain"
                    />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-text">{entry.name}</span>
                    <span className="rounded-sm border border-accent px-1.5 text-[8px] font-bold uppercase tracking-[0.12em] text-accent-text">
                      {entry.roleTag}
                    </span>
                  </div>
                  {entry.description && (
                    <p className="mt-0.5 whitespace-pre-line text-xs leading-relaxed text-text-muted">{entry.description}</p>
                  )}
                </div>
                <div className="no-print flex shrink-0 items-center gap-0.5 opacity-0 group-focus-within:opacity-100 group-hover:opacity-100">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAlly(entry);
                      setAllyModalOpen(true);
                    }}
                    aria-label={`Edit ${entry.name}`}
                    className="rounded p-1 text-text-muted hover:text-text"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({ ...prev, allyEntries: (prev.allyEntries ?? []).filter((x) => x.id !== entry.id) }))
                    }
                    aria-label={`Delete ${entry.name}`}
                    className="rounded p-1 text-text-muted hover:text-danger"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Companions, Pets & Forms" />
            {selectedCompanions.map((comp) => {
              const st = character.companionStates?.[comp.id] ?? { currentHp: 20, maxHp: 20 };
              const setSt = (patch: Partial<typeof st>) =>
                onUpdate((prev) => ({
                  ...prev,
                  companionStates: { ...(prev.companionStates ?? {}), [comp.id]: { ...st, ...patch } },
                }));
              return (
                <div key={comp.id} className="group sheet-card space-y-3 p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-accent text-accent-text">
                      <PawPrint className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <RuleTrigger entry={lookupRuleEntry('companion', comp.id)}>
                        <span className="text-base font-bold text-text hover:text-accent-text">{comp.name}</span>
                      </RuleTrigger>
                      <div className="text-[11px] capitalize text-text-muted">
                        {comp.size} {comp.creatureType}
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`Remove ${comp.name}`}
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          activeCompanionIds: (prev.activeCompanionIds ?? []).filter((id) => id !== comp.id),
                        }))
                      }
                      className="no-print rounded p-1 text-text-muted opacity-0 hover:text-danger group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <div className="rounded-md bg-surface-2 px-2.5 py-2">
                      <div className="text-[10px] text-text-muted">HP</div>
                      <div className="flex items-baseline text-[15px] font-bold text-text">
                        <input
                          type="number"
                          min={0}
                          aria-label={`${comp.name} current HP`}
                          value={st.currentHp}
                          onChange={(e) => setSt({ currentHp: Math.max(0, Number(e.target.value) || 0) })}
                          className="stat-number-input w-[3ch] bg-transparent focus:outline-none"
                        />
                        <span className="px-1">/</span>
                        <input
                          type="number"
                          min={1}
                          aria-label={`${comp.name} max HP`}
                          value={st.maxHp}
                          onChange={(e) => setSt({ maxHp: Math.max(1, Number(e.target.value) || 1) })}
                          className="stat-number-input w-[3ch] bg-transparent focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="rounded-md bg-surface-2 px-2.5 py-2">
                      <div className="text-[10px] text-text-muted">AC</div>
                      <div className="truncate text-[15px] font-bold text-text" title={comp.acFormula}>
                        {comp.acFormula}
                      </div>
                    </div>
                    <div className="rounded-md bg-surface-2 px-2.5 py-2">
                      <div className="text-[10px] text-text-muted">Speed</div>
                      <div className="truncate text-[15px] font-bold text-text" title={comp.speedText}>
                        {comp.speedText}
                      </div>
                    </div>
                  </div>
                  <div className="grid grid-cols-6 gap-1 text-center text-[10px]">
                    {ABILITIES.map((ab) => {
                      const val = comp.abilities[ab];
                      return (
                        <div key={ab}>
                          <div className="uppercase tracking-wider text-text-muted">{ab}</div>
                          <div className="font-semibold text-text">
                            {val} ({formatSigned(Math.floor((val - 10) / 2))})
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {comp.actions.slice(0, 2).map((act, i) => (
                    <p key={i} className="text-xs text-text-muted">
                      <span className="font-semibold text-text">{act.name}.</span> {act.description}
                    </p>
                  ))}
                </div>
              );
            })}
            {companionPickerOpen ? (
              <div className="no-print flex items-center gap-2">
                <select
                  aria-label="Companion or form"
                  value={companionToAdd}
                  onChange={(e) => setCompanionToAdd(e.target.value)}
                  className="wow-input h-9 min-w-0 flex-1 px-2 text-[13px]"
                >
                  {COMPANIONS_DATA.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    onUpdate((prev) => {
                      const list = prev.activeCompanionIds ?? [];
                      if (list.includes(companionToAdd)) return prev;
                      return {
                        ...prev,
                        activeCompanionIds: [...list, companionToAdd],
                        companionStates: {
                          ...(prev.companionStates ?? {}),
                          [companionToAdd]: prev.companionStates?.[companionToAdd] ?? { currentHp: 20, maxHp: 20 },
                        },
                      };
                    });
                    setCompanionPickerOpen(false);
                  }}
                  className="wow-btn-primary h-9 text-[13px]"
                >
                  Add
                </button>
                <button type="button" onClick={() => setCompanionPickerOpen(false)} className="wow-btn-secondary h-9 text-[13px]">
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setCompanionPickerOpen(true)}
                className="no-print flex w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-border-strong py-2.5 text-xs text-text-muted hover:text-text"
              >
                <Plus className="h-3.5 w-3.5" /> Add companion or form
              </button>
            )}
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Lore & Treasure Vault" />
            <div className="sheet-card p-4">
              <textarea
                rows={6}
                value={character.treasureNotes}
                onChange={(e) => onUpdate((prev) => ({ ...prev, treasureNotes: e.target.value }))}
                placeholder="Titles, bank vault items, mounts and campaign boons…"
                aria-label="Lore and treasure"
                className="w-full resize-y bg-transparent text-[13px] leading-relaxed text-text placeholder:text-text-muted focus:outline-none"
              />
            </div>
          </section>
        </div>
      </div>
    </SheetPaperFrame>
  );
}
