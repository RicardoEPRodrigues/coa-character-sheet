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
  const [homebrewOnly, setHomebrewOnly] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [featAsiPick, setFeatAsiPick] = useState<AbilityKey>('str');

  useEffect(() => {
    if (open) {
      setCategory(storeCat);
      setIncludeExtended(activeCharacter?.extendedContentEnabled ?? true);
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open, storeCat, activeCharacter?.extendedContentEnabled]);

  const results = useMemo(
    () => searchCompendium(query, { category, includeExtended, homebrewOnly, limit: 80 }),
    [query, category, includeExtended, homebrewOnly, library]
  );

  const selected = results[selectedIndex] ?? results[0] ?? null;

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

  return (
    <div
      data-hoa-modal="true"
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={closeCompendium}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            setSelectedIndex((i) => Math.min(results.length - 1, i + 1));
          } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            setSelectedIndex((i) => Math.max(0, i - 1));
          }
        }}
        className="sheet-paper modal-faction-frame flex h-[82vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl"
      >
        {/* Top Search Chrome */}
        <div className="border-b border-faction-trim/60 bg-chrome px-4 py-3 text-chrome-ink">
          <div className="flex flex-wrap items-center gap-2">
            <Search className="h-4 w-4 text-faction-secondary" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setSelectedIndex(0);
              }}
              placeholder="Search handbook & campaign homebrew... (Esc to close)"
              className="wow-input min-w-44 flex-1 rounded bg-transparent px-2.5 py-1 text-sm text-chrome-ink placeholder-chrome-muted focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                setHomebrewOnly((v) => !v);
                setSelectedIndex(0);
              }}
              className={`rounded border px-2 py-0.5 text-[11px] font-bold transition ${
                homebrewOnly
                  ? 'border-faction-trim bg-faction-trim text-faction-on-trim'
                  : 'border-chrome-border bg-chrome-elevated text-faction-secondary'
              }`}
            >
              Homebrew ({library.items.length + library.spells.length + library.features.length + library.conditions.length})
            </button>
            <label className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-chrome-muted">
              <input
                type="checkbox"
                checked={includeExtended}
                onChange={(e) => {
                  setIncludeExtended(e.target.checked);
                  setSelectedIndex(0);
                }}
                className="accent-accent"
              />
              <span>Extended CoA</span>
            </label>
            <button
              type="button"
              onClick={() => void exportPack()}
              className="rounded border border-chrome-border bg-chrome-elevated p-1 text-chrome-muted hover:text-chrome-ink"
              title="Export Homebrew Pack (.json)"
            >
              <Download className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => hbFileRef.current?.click()}
              className="rounded border border-chrome-border bg-chrome-elevated p-1 text-chrome-muted hover:text-chrome-ink"
              title="Import Homebrew Pack (.json)"
            >
              <Upload className="h-3.5 w-3.5" />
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
            <button
              type="button"
              onClick={closeCompendium}
              className="rounded p-1 text-chrome-muted hover:bg-chrome-elevated hover:text-chrome-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1">
            {CATEGORY_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setCategory(tab.id);
                  setSelectedIndex(0);
                }}
                className={`rounded px-2 py-0.5 text-[11px] font-bold transition ${
                  category === tab.id
                    ? 'bg-faction-trim text-faction-on-trim'
                    : 'bg-chrome-elevated text-chrome-muted hover:text-chrome-ink'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Two-Pane Body */}
        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[340px_1fr]">
          {/* Results List */}
          <div className="overflow-y-auto border-r border-border-subtle bg-elevated p-2">
            {results.length === 0 ? (
              <div className="p-6 text-center text-xs text-ink-muted">
                No handbook entries matched "{query}".
              </div>
            ) : (
              <div className="space-y-1">
                {results.map((item, idx) => {
                  const isSel = selected?.id === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedIndex(idx)}
                      className={`flex w-full items-start justify-between gap-2 rounded border px-2.5 py-2 text-left transition ${
                        isSel
                          ? 'border-border-strong bg-surface ring-1 ring-accent'
                          : 'border-transparent hover:border-border-subtle hover:bg-surface'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-xs font-bold text-ink">{item.name}</div>
                        <div className="truncate text-[10px] text-ink-muted">{item.subtitle}</div>
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                          item.isHomebrew
                            ? 'bg-accent text-on-accent'
                            : 'bg-accent-soft text-accent'
                        }`}
                      >
                        {item.isHomebrew ? 'Homebrew' : item.category}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Full Entry Preview */}
          <div className="flex min-h-0 flex-col bg-canvas">
            {selected ? (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto p-5">
                  <div className="rounded border-2 border-banner-trim bg-banner px-4 py-2.5 text-banner-ink">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-banner-muted">
                        {selected.category} · {selected.sourceTag ?? 'Heroes of Azeroth'}
                      </span>
                      {selected.extendedOnly && (
                        <span className="rounded border border-banner-trim px-1.5 py-0.5 text-[9px] font-bold uppercase">
                          Extended v1.9/v2.0
                        </span>
                      )}
                    </div>
                    <h4 className="font-sheet-serif mt-0.5 text-lg font-bold">{selected.name}</h4>
                    <p className="text-xs opacity-90">{selected.subtitle}</p>
                  </div>

                  {selected.badges.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {selected.badges.map((b) => (
                        <span
                          key={b}
                          className="rounded border border-border-subtle bg-elevated px-2 py-0.5 text-[10px] font-bold uppercase text-ink-secondary"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  )}

                  {selected.metaRows.length > 0 && (
                    <div className="sheet-card divide-y divide-border-subtle rounded-lg">
                      {selected.metaRows.map((row) => (
                        <div key={row.label} className="flex items-start justify-between gap-3 px-3 py-1.5 text-xs">
                          <span className="font-bold uppercase text-ink-muted">{row.label}</span>
                          <span className="text-right font-semibold text-ink">{row.value}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="sheet-card rounded-lg p-3.5">
                    <div className="mb-1.5 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                      <BookOpen className="h-3.5 w-3.5 text-accent" />
                      <span>Handbook Rules &amp; Mechanics</span>
                    </div>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-ink-secondary">
                      {selected.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-border-subtle bg-elevated px-5 py-3">
                  {renderQuickAction()}
                  <span className="text-[10px] text-ink-muted">↑/↓ navigate · Esc close</span>
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-6 text-xs text-ink-muted">
                Select an entry from the compendium list to view full rules.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
