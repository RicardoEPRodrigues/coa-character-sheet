import { useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Check, Download, Plus, Search, Sparkles, Trash2, Upload, X } from 'lucide-react';
import { ABILITIES, type AbilityKey } from '../../types/index.js';
import {
  getConditionById,
  getFeatById,
  searchCompendium,
  type CompendiumCategory,
} from '../../engine/index.js';
import { useInspectorStore } from '../../store/useInspectorStore.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { useHomebrewStore } from '../../store/useHomebrewStore.js';

const CATEGORY_TABS: { id: CompendiumCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'spell', label: 'Spells' },
  { id: 'talent', label: 'Feats/Talents' },
  { id: 'feature', label: 'Features' },
  { id: 'item', label: 'Items' },
  { id: 'condition', label: 'Conditions' },
  { id: 'class', label: 'Classes' },
  { id: 'race', label: 'Races' },
  { id: 'companion', label: 'Companions' },
  { id: 'background', label: 'Backgrounds' },
];

export function CompendiumModal() {
  const open = useInspectorStore((s) => s.compendiumOpen);
  const storeCat = useInspectorStore((s) => s.compendiumCategory);
  const closeCompendium = useInspectorStore((s) => s.closeCompendium);

  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const updateActiveCharacter = useProfileStore((s) => s.updateActiveCharacter);
  const library = useHomebrewStore((s) => s.library);
  const exportPack = useHomebrewStore((s) => s.exportPack);
  const importPack = useHomebrewStore((s) => s.importPack);

  const inputRef = useRef<HTMLInputElement>(null);
  const hbFileRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CompendiumCategory | 'all'>('all');
  const [includeExtended, setIncludeExtended] = useState(true);
  const storeHomebrewOnly = useInspectorStore((s) => s.compendiumHomebrewOnly);
  const [homebrewOnly, setHomebrewOnly] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [featAsiPick, setFeatAsiPick] = useState<AbilityKey>('str');

  useEffect(() => {
    if (open) {
      setCategory(storeCat);
      setHomebrewOnly(storeHomebrewOnly);
      setIncludeExtended(activeCharacter?.extendedContentEnabled ?? true);
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open, storeCat, storeHomebrewOnly, activeCharacter?.extendedContentEnabled]);

  const results = useMemo(
    () => searchCompendium(query, { category, includeExtended, homebrewOnly, limit: 80 }),
    [query, category, includeExtended, homebrewOnly, library]
  );

  // Group results by category (in sidebar order) so the list reads as sections.
  const ordered = useMemo(() => {
    if (category !== 'all') return results;
    const rank = new Map(CATEGORY_TABS.map((t, i) => [t.id, i]));
    return [...results].sort((a, b) => (rank.get(a.category) ?? 99) - (rank.get(b.category) ?? 99));
  }, [results, category]);
  const selected = ordered[selectedIndex] ?? ordered[0] ?? null;
  const homebrewCount =
    library.items.length + library.spells.length + library.features.length + library.conditions.length;

  useEffect(() => {
    if (!selected || selected.category !== 'talent') return;
    const f = getFeatById(selected.refId);
    if (f?.asiOptions?.from?.[0]) {
      setFeatAsiPick(f.asiOptions.from[0]);
    }
  }, [selected]);

  if (!open) return null;

  const renderQuickAction = () => {
    if (!selected || !activeCharacter) {
      return (
        <p className="text-[11px] italic text-ink-muted">
          Load or create a hero profile to enable one-click sheet additions.
        </p>
      );
    }

    // Homebrew entries clone directly into activeCharacter arrays
    if (selected.isHomebrew) {
      if (selected.category === 'item') {
        const hbItem = library.items.find((x) => x.id === selected.refId);
        if (hbItem) {
          const onChar = (activeCharacter.customItems ?? []).some((x) => x.id === hbItem.id);
          return (
            <button
              type="button"
              onClick={() =>
                updateActiveCharacter((prev) => ({
                  ...prev,
                  customItems: onChar
                    ? (prev.customItems ?? []).filter((x) => x.id !== hbItem.id)
                    : [...(prev.customItems ?? []), JSON.parse(JSON.stringify(hbItem))],
                }))
              }
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
                onChar ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
              }`}
            >
              {onChar ? <Trash2 className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{onChar ? 'Remove from Gear' : 'Add Homebrew Gear to Hero'}</span>
            </button>
          );
        }
      }
      if (selected.category === 'spell') {
        const hbSpell = library.spells.find((x) => x.id === selected.refId);
        if (hbSpell) {
          const onChar = (activeCharacter.customSpells ?? []).some((x) => x.id === hbSpell.id);
          return (
            <button
              type="button"
              onClick={() =>
                updateActiveCharacter((prev) => ({
                  ...prev,
                  customSpells: onChar
                    ? (prev.customSpells ?? []).filter((x) => x.id !== hbSpell.id)
                    : [...(prev.customSpells ?? []), JSON.parse(JSON.stringify(hbSpell))],
                }))
              }
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
                onChar ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
              }`}
            >
              {onChar ? <Trash2 className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{onChar ? 'Remove from Grimoire' : 'Add Homebrew Spell to Hero'}</span>
            </button>
          );
        }
      }
      if (selected.category === 'feature') {
        const hbFeat = library.features.find((x) => x.id === selected.refId);
        if (hbFeat) {
          const onChar = (activeCharacter.customFeatures ?? []).some((x) => x.id === hbFeat.id);
          return (
            <button
              type="button"
              onClick={() =>
                updateActiveCharacter((prev) => ({
                  ...prev,
                  customFeatures: onChar
                    ? (prev.customFeatures ?? []).filter((x) => x.id !== hbFeat.id)
                    : [...(prev.customFeatures ?? []), JSON.parse(JSON.stringify(hbFeat))],
                }))
              }
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
                onChar ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
              }`}
            >
              {onChar ? <Trash2 className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{onChar ? 'Remove Feature' : 'Add Homebrew Feature to Hero'}</span>
            </button>
          );
        }
      }
      if (selected.category === 'condition') {
        const hbCond = library.conditions.find((x) => x.id === selected.refId);
        if (hbCond) {
          const onChar = (activeCharacter.customConditions ?? []).some((x) => x.id === hbCond.id && x.active);
          return (
            <button
              type="button"
              onClick={() =>
                updateActiveCharacter((prev) => {
                  const list = prev.customConditions ?? [];
                  const existing = list.find((x) => x.id === hbCond.id);
                  return {
                    ...prev,
                    customConditions: existing
                      ? list.map((x) => (x.id === hbCond.id ? { ...x, active: !x.active } : x))
                      : [...list, { ...JSON.parse(JSON.stringify(hbCond)), active: true }],
                  };
                })
              }
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
                onChar ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{onChar ? 'Deactivate Condition' : 'Activate Homebrew Condition'}</span>
            </button>
          );
        }
      }
    }

    if (selected.category === 'spell') {
      const known = activeCharacter.knownSpellIds.includes(selected.refId);
      return (
        <button
          type="button"
          onClick={() =>
            updateActiveCharacter((prev) => ({
              ...prev,
              knownSpellIds: known
                ? prev.knownSpellIds.filter((id) => id !== selected.refId)
                : [...prev.knownSpellIds, selected.refId],
              preparedSpellIds: known
                ? prev.preparedSpellIds.filter((id) => id !== selected.refId)
                : [...prev.preparedSpellIds, selected.refId],
            }))
          }
          className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
            known ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
          }`}
        >
          {known ? <Trash2 className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{known ? 'Remove from Grimoire' : 'Add Spell to Grimoire'}</span>
        </button>
      );
    }

    if (selected.category === 'item') {
      return (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              updateActiveCharacter((prev) => ({
                ...prev,
                inventory: [
                  ...prev.inventory,
                  {
                    instanceId: `comp-${Date.now()}`,
                    itemId: selected.refId,
                    quantity: 1,
                    equipped: true,
                  },
                ],
              }))
            }
            className="inline-flex items-center gap-1 rounded bg-accent px-3 py-1.5 text-xs font-bold text-on-accent"
          >
            <Plus className="h-3.5 w-3.5" /> Add &amp; Equip Item
          </button>
          <button
            type="button"
            onClick={() =>
              updateActiveCharacter((prev) => ({
                ...prev,
                inventory: [
                  ...prev.inventory,
                  {
                    instanceId: `comp-${Date.now()}`,
                    itemId: selected.refId,
                    quantity: 1,
                    equipped: false,
                  },
                ],
              }))
            }
            className="inline-flex items-center gap-1 rounded border border-border-strong bg-surface px-3 py-1.5 text-xs font-bold text-ink"
          >
            <Plus className="h-3.5 w-3.5" /> Add to Pack
          </button>
        </div>
      );
    }

    if (selected.category === 'talent') {
      const hasFeat = activeCharacter.featIds.includes(selected.refId);
      const featDef = getFeatById(selected.refId);
      return (
        <div className="flex flex-wrap items-center gap-2">
          {!hasFeat && featDef?.asiOptions && (
            <select
              value={featAsiPick}
              onChange={(e) => setFeatAsiPick(e.target.value as AbilityKey)}
              className="rounded border border-border-strong bg-surface px-2 py-1 text-xs font-bold text-ink"
            >
              {(featDef.asiOptions.from ?? [...ABILITIES]).map((ab) => (
                <option key={ab} value={ab}>
                  +{featDef.asiOptions!.amount} {ab.toUpperCase()}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() =>
              updateActiveCharacter((prev) => {
                if (hasFeat) {
                  const nextAsi = { ...prev.featAsiChoices };
                  delete nextAsi[selected.refId];
                  return {
                    ...prev,
                    featIds: prev.featIds.filter((id) => id !== selected.refId),
                    featAsiChoices: nextAsi,
                  };
                }
                const nextAsi = { ...prev.featAsiChoices };
                if (featDef?.asiOptions) {
                  nextAsi[selected.refId] = { [featAsiPick]: featDef.asiOptions.amount };
                }
                return {
                  ...prev,
                  featIds: [...prev.featIds, selected.refId],
                  featAsiChoices: nextAsi,
                };
              })
            }
            className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
              hasFeat ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
            }`}
          >
            {hasFeat ? <Trash2 className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{hasFeat ? 'Remove Feat / Talent' : 'Add Feat / Talent'}</span>
          </button>
        </div>
      );
    }

    if (selected.category === 'condition') {
      const condDef = getConditionById(selected.refId);
      const isForm = condDef?.category === 'form';
      const active = isForm
        ? activeCharacter.activeFormId === selected.refId
        : activeCharacter.activeConditions.includes(selected.refId);
      return (
        <button
          type="button"
          onClick={() =>
            updateActiveCharacter((prev) => {
              if (isForm) {
                return {
                  ...prev,
                  activeFormId: prev.activeFormId === selected.refId ? undefined : selected.refId,
                };
              }
              return {
                ...prev,
                activeConditions: active
                  ? prev.activeConditions.filter((c) => c !== selected.refId)
                  : [...prev.activeConditions, selected.refId],
              };
            })
          }
          className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
            active ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>{active ? `Deactivate ${selected.name}` : `Activate ${selected.name}`}</span>
        </button>
      );
    }

    if (selected.category === 'companion') {
      const pinned = (activeCharacter.activeCompanionIds ?? []).includes(selected.refId);
      return (
        <button
          type="button"
          onClick={() =>
            updateActiveCharacter((prev) => ({
              ...prev,
              activeCompanionIds: pinned
                ? (prev.activeCompanionIds ?? []).filter((id) => id !== selected.refId)
                : [...(prev.activeCompanionIds ?? []), selected.refId],
            }))
          }
          className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold ${
            pinned ? 'bg-danger text-on-accent' : 'bg-accent text-on-accent'
          }`}
        >
          {pinned ? <Check className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{pinned ? 'Unpin Companion' : 'Add Companion to Bio Sheet'}</span>
        </button>
      );
    }

    if (selected.category === 'background') {
      const currentBg = activeCharacter.backgroundId === selected.refId;
      return (
        <button
          type="button"
          onClick={() =>
            updateActiveCharacter((prev) => ({
              ...prev,
              backgroundId: selected.refId,
            }))
          }
          className="inline-flex items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-xs font-bold text-on-accent"
        >
          <Check className="h-3.5 w-3.5" />
          <span>{currentBg ? 'Active Background' : 'Set as Hero Background'}</span>
        </button>
      );
    }

    return null;
  };

  const sourceChip = (active: boolean) =>
    `rounded-full border px-2.5 py-1 text-xs font-semibold transition ${
      active ? 'border-accent bg-accent-soft text-ink' : 'border-border-subtle text-ink-muted hover:text-ink'
    }`;
  const sourceLabel = (item: { isHomebrew?: boolean; extendedOnly: boolean }) =>
    item.isHomebrew ? 'Homebrew' : item.extendedOnly ? 'Extended' : 'Handbook';
  const sourceBadge = (item: { isHomebrew?: boolean; extendedOnly: boolean }) =>
    item.isHomebrew
      ? 'bg-accent text-on-accent'
      : item.extendedOnly
        ? 'border border-border-strong text-ink-secondary'
        : 'bg-elevated text-ink-muted';

  return (
    <div
      data-hoa-modal="true"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
      onClick={closeCompendium}
    >
      <div
        role="dialog"
        aria-label="Compendium"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex((i) => Math.min(ordered.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex((i) => Math.max(0, i - 1));
          }
        }}
        className="modal-faction-frame flex h-[86vh] w-full max-w-6xl flex-col overflow-hidden"
      >
        {/* Search */}
        <div className="border-b border-border-subtle px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex flex-1 items-center gap-2 rounded-md border border-border-subtle bg-elevated px-3 focus-within:border-accent">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIndex(0);
                }}
                placeholder="Search spells, talents, items, rules…"
                aria-label="Search the compendium"
                className="min-w-0 flex-1 bg-transparent py-2 text-sm text-ink placeholder:text-ink-muted focus:outline-none"
              />
              <kbd className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">Esc</kbd>
            </div>
            <button
              type="button"
              onClick={closeCompendium}
              aria-label="Close compendium"
              className="rounded-md p-2 text-ink-muted hover:bg-elevated hover:text-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Sources</span>
            <button
              type="button"
              aria-pressed={!homebrewOnly}
              onClick={() => {
                setHomebrewOnly(false);
                setSelectedIndex(0);
              }}
              className={sourceChip(!homebrewOnly)}
            >
              Handbook
            </button>
            <button
              type="button"
              aria-pressed={includeExtended}
              onClick={() => {
                setIncludeExtended((v) => !v);
                setSelectedIndex(0);
              }}
              className={sourceChip(includeExtended)}
            >
              Extended CoA
            </button>
            <button
              type="button"
              aria-pressed={homebrewOnly}
              onClick={() => {
                setHomebrewOnly((v) => !v);
                setSelectedIndex(0);
              }}
              className={sourceChip(homebrewOnly)}
            >
              Homebrew only ({homebrewCount})
            </button>
          </div>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[170px_300px_1fr]">
          {/* Category sidebar */}
          <nav className="hidden flex-col justify-between overflow-y-auto border-r border-border-subtle p-2 md:flex" aria-label="Categories">
            <div className="space-y-0.5">
              {CATEGORY_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={category === tab.id ? 'true' : undefined}
                  onClick={() => {
                    setCategory(tab.id);
                    setSelectedIndex(0);
                  }}
                  className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-sm transition ${
                    category === tab.id ? 'bg-accent-soft font-semibold text-ink' : 'text-ink-secondary hover:bg-elevated hover:text-ink'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <div className="mt-3 space-y-1 border-t border-border-subtle pt-3">
              <div className="px-2.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">Homebrew library</div>
              <button
                type="button"
                onClick={() => hbFileRef.current?.click()}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-ink-secondary hover:bg-elevated hover:text-ink"
              >
                <Upload className="h-3.5 w-3.5" /> Import
              </button>
              <button
                type="button"
                onClick={() => void exportPack()}
                className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-left text-sm text-ink-secondary hover:bg-elevated hover:text-ink"
              >
                <Download className="h-3.5 w-3.5" /> Export
              </button>
              <input
                ref={hbFileRef}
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
          </nav>

          {/* Mobile category picker */}
          <div className="border-b border-border-subtle p-2 md:hidden">
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as CompendiumCategory | 'all');
                setSelectedIndex(0);
              }}
              aria-label="Category"
              className="wow-input w-full px-2 py-1.5 text-sm"
            >
              {CATEGORY_TABS.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          {/* Results */}
          <div className="min-h-0 overflow-y-auto border-r border-border-subtle p-2">
            {ordered.length === 0 ? (
              <div className="p-6 text-center text-sm text-ink-muted">
                {query ? `Nothing matched "${query}".` : 'No entries in this category.'}
              </div>
            ) : (
              <ul className="space-y-0.5">
                {ordered.map((item, idx) => {
                  const isSel = selected?.id === item.id;
                  const showGroup = category === 'all' && (idx === 0 || ordered[idx - 1].category !== item.category);
                  return (
                    <li key={item.id}>
                      {showGroup && (
                        <div className="px-2 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted first:pt-1">
                          {CATEGORY_TABS.find((t) => t.id === item.category)?.label ?? item.category}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        aria-current={isSel ? 'true' : undefined}
                        className={`flex w-full items-start justify-between gap-2 rounded-md px-2.5 py-2 text-left transition ${
                          isSel ? 'bg-accent-soft ring-1 ring-accent' : 'hover:bg-elevated'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-ink">{item.name}</div>
                          <div className="truncate text-xs text-ink-muted">{item.subtitle}</div>
                        </div>
                        <span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${sourceBadge(item)}`}>
                          {sourceLabel(item)}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          {/* Rule inspector */}
          <div className="flex min-h-0 flex-col">
            {selected ? (
              <>
                <div className="flex-1 space-y-4 overflow-y-auto p-5">
                  <div className="border-b border-border-subtle pb-3">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <span>{selected.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selected.isHomebrew ? 'Campaign homebrew' : selected.sourceTag ?? 'Heroes of Azeroth'}</span>
                      {selected.extendedOnly && (
                        <span className="rounded border border-border-strong px-1.5 py-0.5 normal-case tracking-normal">Extended CoA</span>
                      )}
                    </div>
                    <h4 className="mt-1 font-display text-2xl font-bold text-ink">{selected.name}</h4>
                    <p className="text-sm text-ink-muted">{selected.subtitle}</p>
                  </div>

                  {selected.badges.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selected.badges.map((b) => (
                        <span key={b} className="rounded-full bg-elevated px-2.5 py-0.5 text-xs font-medium text-ink-secondary">
                          {b}
                        </span>
                      ))}
                    </div>
                  )}

                  {selected.metaRows.length > 0 && (
                    <dl className="divide-y divide-border-subtle rounded-md border border-border-subtle">
                      {selected.metaRows.map((row) => (
                        <div key={row.label} className="flex items-start justify-between gap-3 px-3 py-2 text-sm">
                          <dt className="text-ink-muted">{row.label}</dt>
                          <dd className="text-right font-medium text-ink">{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                      <BookOpen className="h-3.5 w-3.5" />
                      Rules text
                    </div>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-ink-secondary">{selected.description}</p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-border-subtle px-5 py-3">
                  {renderQuickAction()}
                  <span className="hidden text-xs text-ink-muted sm:block">↑/↓ to browse · Esc to close</span>
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-6 text-sm text-ink-muted">
                Pick an entry to read its rules.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
