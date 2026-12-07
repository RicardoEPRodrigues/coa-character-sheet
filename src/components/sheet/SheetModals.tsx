import { useEffect, useState } from 'react';
import { Check, Plus, Search, X } from 'lucide-react';
import { ABILITIES, type AbilityKey, type CharacterState, type FeatDef, type SpellDef } from '../../types/index.js';
import { getClassById, SPELLS_DATA, TALENTS_DATA } from '../../engine/index.js';

export function FeatPickerModal({
  open,
  character,
  onClose,
  onToggleFeat,
}: {
  open: boolean;
  character: CharacterState;
  onClose: () => void;
  onToggleFeat: (feat: FeatDef, asiPick?: AbilityKey) => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>('all');
  const [asiPicks, setAsiPicks] = useState<Record<string, AbilityKey>>({});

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

  const categories = ['all', 'general', 'racial', 'multiclass', 'fighting_style', 'origin', 'class_feat', 'talent_feat'];
  const filtered = TALENTS_DATA.filter((f) => {
    if (f.category === 'profession') return false;
    if (!character.extendedContentEnabled && f.extendedOnly) return false;
    if (category !== 'all' && f.category !== category) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return (
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        (f.prerequisiteText?.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  return (
    <div data-hoa-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="sheet-paper modal-faction-frame flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-4 py-2.5 text-chrome-ink">
          <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
            Feats &amp; Talents Compendium ({filtered.length})
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 border-b border-border-subtle bg-elevated p-3">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search feats, racial traits, prerequisites..."
                className="wow-input w-full rounded border border-border-strong bg-surface py-1 pl-8 pr-2 text-xs text-ink"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  category === cat ? 'bg-accent text-on-accent' : 'bg-surface text-ink-secondary hover:text-ink'
                }`}
              >
                {cat.replace(/_/g, ' ')}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {filtered.slice(0, 80).map((f) => {
            const active = character.featIds.includes(f.id);
            const asiFrom = f.asiOptions?.from;
            const chosenAsi = asiPicks[f.id] ?? asiFrom?.[0] ?? ABILITIES[0];
            return (
              <div key={f.id} className="sheet-card rounded p-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-ink">{f.name}</span>
                      <span className="rounded bg-elevated px-1.5 py-0.5 text-[9px] font-bold uppercase text-ink-muted">
                        {f.category.replace(/_/g, ' ')}
                      </span>
                      {f.prerequisiteText && (
                        <span className="text-[10px] italic text-ink-muted">Prereq: {f.prerequisiteText}</span>
                      )}
                    </div>
                    <p className="mt-1 text-[11px] leading-snug text-ink-secondary">{f.description}</p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end gap-1">
                    {f.asiOptions && !active && (
                      <select
                        value={chosenAsi}
                        onChange={(e) =>
                          setAsiPicks((p) => ({ ...p, [f.id]: e.target.value as AbilityKey }))
                        }
                        className="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 text-[10px] font-bold text-ink"
                      >
                        {(f.asiOptions.from ?? [...ABILITIES]).map((ab) => (
                          <option key={ab} value={ab}>
                            +{f.asiOptions!.amount} {ab.toUpperCase()}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() => onToggleFeat(f, f.asiOptions ? chosenAsi : undefined)}
                      className={`inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-bold ${
                        active ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
                      }`}
                    >
                      {active ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />}
                      <span>{active ? 'Remove' : 'Add Feat'}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ClassOptionPickerModal({
  open,
  character,
  onClose,
  onToggleOption,
}: {
  open: boolean;
  character: CharacterState;
  onClose: () => void;
  onToggleOption: (classId: string, listId: string, itemId: string) => void;
}) {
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

  const classLists = character.classes
    .map((entry) => {
      const cls = getClassById(entry.classId);
      return cls && cls.extraLists?.length ? { entry, cls, lists: cls.extraLists } : null;
    })
    .filter((x): x is NonNullable<typeof x> => Boolean(x));

  return (
    <div data-hoa-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="sheet-paper modal-faction-frame flex max-h-[82vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-4 py-2.5 text-chrome-ink">
          <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
            Class Talents, Gifts &amp; Runeforging Options
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          {classLists.length === 0 ? (
            <p className="text-xs text-ink-muted">
              Current class has no separate extra-options list (use + Feat or Custom Trait on the sheet).
            </p>
          ) : (
            classLists.map(({ entry, cls, lists }) =>
              lists.map((list) => {
                const picked = entry.selectedOptions?.[list.id] ?? [];
                return (
                  <div key={`${cls.id}-${list.id}`} className="space-y-2">
                    <h4 className="font-sheet-serif text-xs font-bold uppercase text-ink">
                      {cls.name} — {list.name} ({picked.length} selected)
                    </h4>
                    <div className="space-y-1.5">
                      {list.items.map((item) => {
                        const active = picked.includes(item.id);
                        return (
                          <div key={item.id} className="sheet-card flex items-start justify-between gap-2 rounded p-2">
                            <div>
                              <div className="text-xs font-bold text-ink">
                                {item.name}{' '}
                                {item.prerequisite && (
                                  <span className="text-[10px] font-normal italic text-ink-muted">
                                    ({item.prerequisite})
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-[11px] text-ink-secondary">{item.description}</p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onToggleOption(cls.id, list.id, item.id)}
                              className={`shrink-0 rounded px-2.5 py-1 text-[11px] font-bold ${
                                active ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
                              }`}
                            >
                              {active ? 'Remove' : 'Select'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )
          )}
        </div>
      </div>
    </div>
  );
}

export function SpellPickerModal({
  open,
  character,
  onClose,
  onToggleSpell,
}: {
  open: boolean;
  character: CharacterState;
  onClose: () => void;
  onToggleSpell: (spell: SpellDef) => void;
}) {
  const [query, setQuery] = useState('');
  const [levelFilter, setLevelFilter] = useState<number | 'all'>('all');
  const [onlyMyClasses, setOnlyMyClasses] = useState(true);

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

  const myClassIds = new Set(character.classes.map((c) => c.classId));
  if (myClassIds.has('evoker')) myClassIds.add('mage');

  const filtered = SPELLS_DATA.filter((sp) => {
    if (!character.extendedContentEnabled && sp.extendedOnly) return false;
    if (levelFilter !== 'all' && sp.level !== levelFilter) return false;
    if (onlyMyClasses && !sp.classes.some((c) => myClassIds.has(c))) return false;
    if (query.trim()) {
      const q = query.toLowerCase();
      return sp.name.toLowerCase().includes(q) || sp.school.toLowerCase().includes(q);
    }
    return true;
  });

  return (
    <div data-hoa-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div className="sheet-paper modal-faction-frame flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-4 py-2.5 text-chrome-ink">
          <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
            Grimoire &amp; Spell Compendium ({filtered.length})
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 border-b border-border-subtle bg-elevated p-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search spells or schools..."
                className="wow-input w-full rounded border border-border-strong bg-surface py-1 pl-8 pr-2 text-xs text-ink"
              />
            </div>
            <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                checked={onlyMyClasses}
                onChange={(e) => setOnlyMyClasses(e.target.checked)}
                className="accent-accent"
              />
              <span>My Class List Only</span>
            </label>
          </div>
          <div className="flex flex-wrap gap-1">
            {(['all', 0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const).map((lvl) => (
              <button
                key={String(lvl)}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                  levelFilter === lvl ? 'bg-accent text-on-accent' : 'bg-surface text-ink-secondary hover:text-ink'
                }`}
              >
                {lvl === 'all' ? 'All' : lvl === 0 ? 'Cantrip' : `Lv ${lvl}`}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 space-y-1.5 overflow-y-auto p-3">
          {filtered.slice(0, 100).map((sp) => {
            const known = character.knownSpellIds.includes(sp.id);
            return (
              <div key={sp.id} className="sheet-card flex items-start justify-between gap-2 rounded p-2.5">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-ink">{sp.name}</span>
                    <span className="rounded bg-elevated px-1.5 py-0.5 text-[9px] font-bold uppercase text-ink-muted">
                      {sp.level === 0 ? 'Cantrip' : `Lv ${sp.level}`} · {sp.school}
                    </span>
                    {sp.concentration && <span className="rounded bg-accent-soft px-1 text-[9px] font-bold text-accent">Conc</span>}
                    {sp.ritual && <span className="rounded bg-accent-soft px-1 text-[9px] font-bold text-accent">Ritual</span>}
                    {sp.sourceTag && <span className="text-[9px] font-semibold text-ink-muted">[{sp.sourceTag}]</span>}
                  </div>
                  <div className="mt-0.5 text-[10px] text-ink-muted">
                    {sp.castingTime} · {sp.range} · {sp.components} · {sp.duration}
                  </div>
                  <p className="mt-1 text-[11px] leading-snug text-ink-secondary">{sp.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onToggleSpell(sp)}
                  className={`shrink-0 rounded px-2.5 py-1 text-[11px] font-bold ${
                    known ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
                  }`}
                >
                  {known ? 'Remove' : '+ Add'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
