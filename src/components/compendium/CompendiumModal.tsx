import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Award,
  BookOpen,
  Check,
  CheckSquare,
  Download,
  Gem,
  Layers,
  Library,
  ListChecks,
  ListPlus,
  PawPrint,
  Plus,
  ScrollText,
  Search,
  Shield,
  Sparkles,
  Star,
  Trash2,
  Upload,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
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

const CATEGORY_ICONS: Record<CompendiumCategory | 'all', LucideIcon> = {
  all: Layers,
  spell: Sparkles,
  talent: Star,
  feature: ListChecks,
  item: Gem,
  condition: Activity,
  class: Shield,
  race: Users,
  companion: PawPrint,
  background: ScrollText,
  trait: Award,
  class_option: ListPlus,
};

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

  const counts = useMemo(() => {
    const all = searchCompendium(query, { category: 'all', includeExtended, homebrewOnly, limit: 100000 });
    const c: Record<string, number> = { all: all.length };
    for (const e of all) c[e.category] = (c[e.category] ?? 0) + 1;
    return c;
  }, [query, includeExtended, homebrewOnly, library]);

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
        <p className="text-xs text-text-muted">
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
              className={actionCls(onChar)}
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
              className={actionCls(onChar)}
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
              className={actionCls(onChar)}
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
              className={actionCls(onChar)}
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
          className={actionCls(known)}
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
            className={actionCls(false)}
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
            className={actionCls(true)}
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
              className="wow-input h-10 w-auto"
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
            className={actionCls(hasFeat)}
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
          className={actionCls(active)}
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
          className={actionCls(pinned)}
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
          className={actionCls(false)}
        >
          <Check className="h-3.5 w-3.5" />
          <span>{currentBg ? 'Active Background' : 'Set as Hero Background'}</span>
        </button>
      );
    }

    return null;
  };

  const sourceLabel = (item: { isHomebrew?: boolean; extendedOnly: boolean }) =>
    item.isHomebrew ? 'Homebrew' : item.extendedOnly ? 'CoA Ext.' : 'Handbook';
  const sourceTone = (item: { isHomebrew?: boolean; extendedOnly: boolean }) =>
    item.isHomebrew
      ? 'border-accent text-accent-text'
      : item.extendedOnly
        ? 'border-border-strong text-text'
        : 'border-border-strong text-text-muted';
  const categoryLabel = (id: CompendiumCategory | 'all') =>
    CATEGORY_TABS.find((t) => t.id === id)?.label ?? (id === 'trait' ? 'Traits' : id === 'class_option' ? 'Class options' : id);
  const entryState = (item: (typeof ordered)[number]): string | null => {
    if (!activeCharacter || item.isHomebrew) return null;
    if (item.category === 'spell' && activeCharacter.knownSpellIds.includes(item.refId)) return 'In grimoire';
    if (item.category === 'talent' && activeCharacter.featIds.includes(item.refId)) return 'Taken';
    if (item.category === 'item') {
      const inv = activeCharacter.inventory.filter((x) => x.itemId === item.refId);
      if (inv.some((x) => x.equipped)) return 'Equipped';
      if (inv.length > 0) return 'In pack';
    }
    if (item.category === 'background' && activeCharacter.backgroundId === item.refId) return 'Current';
    return null;
  };
  const SelectedIcon = selected ? CATEGORY_ICONS[selected.category] : Layers;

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
        className="flex h-[88vh] w-full max-w-[1280px] flex-col overflow-hidden rounded-xl border border-border-strong bg-bg shadow-2xl"
      >
        {/* Header: title, search, sources */}
        <div className="flex flex-wrap items-center gap-3 border-b border-border px-5 py-3.5">
          <span className="flex items-center gap-2.5 pr-2">
            <Library className="h-5 w-5 text-accent-text" />
            <span className="font-display text-lg font-bold uppercase tracking-[0.15em] text-text">Compendium</span>
          </span>
          <label className="flex h-10 min-w-[220px] flex-1 items-center gap-2.5 rounded-md border border-accent bg-surface px-3.5 focus-within:ring-2 focus-within:ring-accent-soft">
            <Search className="h-4 w-4 shrink-0 text-text-muted" />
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
              className="input-plain min-w-0 flex-1 text-[15px] placeholder:text-text-muted"
            />
            <kbd className="rounded border border-border-strong px-1.5 py-0.5 text-[10px] font-semibold text-text-muted">Esc</kbd>
          </label>
          <div className="flex flex-wrap items-center gap-1.5" aria-label="Sources">
            {(
              [
                ['Handbook', !homebrewOnly, () => setHomebrewOnly(false)],
                ['Extended CoA', includeExtended, () => setIncludeExtended((v) => !v)],
                [`Homebrew only (${homebrewCount})`, homebrewOnly, () => setHomebrewOnly((v) => !v)],
              ] as const
            ).map(([label, on, toggle]) => (
              <button
                key={label}
                type="button"
                aria-pressed={on}
                onClick={() => {
                  toggle();
                  setSelectedIndex(0);
                }}
                className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition ${
                  on ? 'border-accent text-accent-text' : 'border-border-strong text-text-muted hover:text-text'
                }`}
              >
                {on && <Check className="h-3.5 w-3.5" />}
                {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={closeCompendium}
            aria-label="Close compendium"
            className="topbar-icon-btn"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 md:grid-cols-[220px_minmax(0,1fr)_minmax(0,420px)]">
          {/* Category rail */}
          <nav className="hidden flex-col justify-between overflow-y-auto border-r border-border p-2.5 md:flex" aria-label="Categories">
            <div className="space-y-0.5">
              <div className="tile-label px-2.5 pb-2 pt-1.5">Browse</div>
              {CATEGORY_TABS.map((tab) => {
                const Icon = CATEGORY_ICONS[tab.id];
                const active = category === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={active ? 'true' : undefined}
                    onClick={() => {
                      setCategory(tab.id);
                      setSelectedIndex(0);
                    }}
                    className={`flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] transition ${
                      active ? 'bg-surface-2 font-semibold text-accent-text' : 'text-text hover:bg-surface'
                    }`}
                  >
                    <Icon className={`h-4 w-4 ${active ? 'text-accent-text' : 'text-text-muted'}`} />
                    <span className="flex-1">{tab.label}</span>
                    <span className="text-[11px] text-text-muted">{counts[tab.id] ?? 0}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-3 space-y-0.5 border-t border-border pt-3">
              <div className="tile-label px-2.5 pb-1.5">Campaign homebrew</div>
              <button
                type="button"
                onClick={() => hbFileRef.current?.click()}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] text-text hover:bg-surface"
              >
                <Upload className="h-4 w-4 text-text-muted" /> Import pack
              </button>
              <button
                type="button"
                onClick={() => void exportPack()}
                className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-1.5 text-left text-[13px] text-text hover:bg-surface"
              >
                <Download className="h-4 w-4 text-text-muted" /> Export pack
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
          <div className="border-b border-border p-2 md:hidden">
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
          <div className="flex min-h-0 flex-col border-r border-border">
            <div className="border-b border-border px-4 py-2.5 text-[13px] text-text-muted">
              {query.trim()
                ? `${ordered.length}${ordered.length >= 80 ? '+' : ''} results for “${query.trim()}”`
                : `${categoryLabel(category)} · ${counts[category] ?? ordered.length} entries`}
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {ordered.length === 0 ? (
                <div className="p-6 text-center text-sm text-text-muted">
                  {query ? `Nothing matched "${query}".` : 'No entries in this category.'}
                </div>
              ) : (
                <ul>
                  {ordered.map((item, idx) => {
                    const isSel = selected?.id === item.id;
                    const showGroup = idx === 0 || ordered[idx - 1].category !== item.category;
                    const groupCount = ordered.filter((x) => x.category === item.category).length;
                    const Icon = CATEGORY_ICONS[item.category];
                    const state = entryState(item);
                    return (
                      <li key={item.id}>
                        {showGroup && (
                          <div className="tile-label border-b border-border bg-surface-2 px-4 py-2">
                            {categoryLabel(item.category)} · {groupCount}
                          </div>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedIndex(idx)}
                          aria-current={isSel ? 'true' : undefined}
                          className={`flex w-full items-center gap-3 border-b border-l-2 border-b-border px-4 py-2.5 text-left transition ${
                            isSel ? 'border-l-accent bg-surface-2' : 'border-l-transparent hover:bg-surface'
                          }`}
                        >
                          <Icon className="h-4 w-4 shrink-0 text-text-muted" />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-semibold text-text">{item.name}</span>
                              <span
                                className={`shrink-0 rounded border px-1.5 py-px font-display text-[9px] font-bold uppercase tracking-[0.1em] ${sourceTone(item)}`}
                              >
                                {sourceLabel(item)}
                              </span>
                            </span>
                            <span className="block truncate text-xs text-text-muted">{item.subtitle}</span>
                          </span>
                          {state && (
                            <span className="flex shrink-0 items-center gap-1 text-[11px] text-success">
                              <CheckSquare className="h-3.5 w-3.5" />
                              {state}
                            </span>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
            <div className="flex items-center gap-4 border-t border-border px-4 py-2 text-[11px] text-text-muted">
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-border-strong px-1.5 py-px">↑↓</kbd> move
              </span>
              <span className="flex items-center gap-1.5">
                <kbd className="rounded border border-border-strong px-1.5 py-px">Esc</kbd> close
              </span>
            </div>
          </div>

          {/* Rule inspector */}
          <div className="flex min-h-0 flex-col">
            {selected ? (
              <>
                <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 font-display text-[11px] font-bold uppercase tracking-[0.15em] text-accent-text">
                      <SelectedIcon className="h-3.5 w-3.5" />
                      <span className="truncate">
                        {categoryLabel(selected.category).replace(/s$/, '')} · {selected.subtitle}
                      </span>
                    </div>
                    <h4 className="font-display text-[28px] font-bold leading-tight text-text" style={{ fontVariant: 'small-caps' }}>
                      {selected.name}
                    </h4>
                    <div className="flex flex-wrap gap-1.5">
                      <span
                        className={`rounded border px-1.5 py-px font-display text-[9px] font-bold uppercase tracking-[0.1em] ${sourceTone(selected)}`}
                      >
                        {selected.isHomebrew ? 'Homebrew' : selected.sourceTag ?? sourceLabel(selected)}
                      </span>
                      {selected.badges.map((b) => (
                        <span
                          key={b}
                          className="rounded border border-border-strong px-1.5 py-px font-display text-[9px] font-bold uppercase tracking-[0.1em] text-text-muted"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>

                  {selected.metaRows.length > 0 && (
                    <dl className="grid grid-cols-2 gap-2.5">
                      {selected.metaRows.map((row) => (
                        <div key={row.label} className="rounded-md border border-border bg-surface px-3 py-2">
                          <dt className="text-[11px] text-text-muted">{row.label}</dt>
                          <dd className="mt-0.5 text-[13px] font-semibold text-text">{row.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}

                  <div>
                    <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                      <BookOpen className="h-3.5 w-3.5" />
                      Rules text
                    </div>
                    <p className="whitespace-pre-line text-sm leading-relaxed text-text">{selected.description}</p>
                  </div>
                </div>

                <div className="space-y-3 border-t border-border px-5 py-4">
                  {entryState(selected) && activeCharacter && (
                    <div className="flex items-center gap-2 rounded-md bg-surface px-3 py-2 text-xs text-text">
                      <CheckSquare className="h-3.5 w-3.5 text-success" />
                      {entryState(selected)} · {activeCharacter.name}
                    </div>
                  )}
                  {renderQuickAction()}
                </div>
              </>
            ) : (
              <div className="flex flex-1 items-center justify-center p-6 text-sm text-text-muted">
                Pick an entry to read its rules.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function actionCls(remove: boolean): string {
  return `inline-flex h-10 items-center justify-center gap-2 rounded-md px-4 text-sm font-semibold transition ${
    remove ? 'border border-border-strong text-text hover:border-danger hover:text-danger' : 'bg-accent text-on-accent hover:brightness-110'
  }`;
}
