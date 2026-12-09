import { useState } from 'react';
import {
  Brain,
  ChevronDown,
  ChevronUp,
  Dices,
  Plus,
  Search,
  Sparkles,
  Square,
  SquareCheck,
  Star,
  Trash2,
  WandSparkles,
  X,
} from 'lucide-react';
import type {
  AbilityKey,
  CharacterState,
  CustomFeatureEntry,
  CustomSpellEntry,
  DerivedCharacterStats,
  FeatDef,
  SpellDef,
} from '../../types/index.js';
import {
  getBackgroundById,
  getClassById,
  getFeatById,
  getRaceById,
  getSpecialHeritageById,
  getSpellById,
  getSubraceById,
  lookupRuleEntry,
  type CompendiumEntry,
} from '../../engine/index.js';
import { useHomebrewStore } from '../../store/useHomebrewStore.js';
import {
  formatSigned,
  rarityBorderClass,
  rarityTextClass,
  rollD20WithState,
  rollDamageString,
  type AdvState,
} from '../../components/shared/sheetUtils.js';
import { RuleTrigger } from '../../components/compendium/RuleTooltip.js';
import { OverridePopover } from '../../components/sheet/OverridePopover.js';
import { ClassOptionPickerModal, FeatPickerModal, SpellPickerModal } from '../../components/sheet/SheetModals.js';
import { CustomFeatureModal, CustomSpellModal } from '../../components/homebrew/CustomPowerModals.js';
import { GrimoireSectionHeader, SheetPaperFrame } from '../../components/sheet/SheetOrnaments.js';

type ActionFilter = 'all' | 'action' | 'bonus_action' | 'reaction' | 'passive';

function detectActionType(text: string, explicit?: string): Exclude<ActionFilter, 'all'> {
  if (explicit === 'action' || explicit === 'bonus_action' || explicit === 'reaction' || explicit === 'passive') {
    return explicit;
  }
  const low = text.toLowerCase();
  if (low.includes('bonus action')) return 'bonus_action';
  if (low.includes('reaction')) return 'reaction';
  if (low.includes('as an action') || low.includes('take the attack action')) return 'action';
  return 'passive';
}

export function SheetPagePowers({
  character,
  derived,
  onUpdate,
  onRoll,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: (updater: (prev: CharacterState) => CharacterState) => void;
  onRoll: (label: string, detail: string, total: number, advState?: AdvState, natFlag?: 'nat20' | 'nat1') => void;
}) {
  const [actionFilter, setActionFilter] = useState<ActionFilter>('all');
  const [featModalOpen, setFeatModalOpen] = useState(false);
  const [optModalOpen, setOptModalOpen] = useState(false);
  const [customFeatModalOpen, setCustomFeatModalOpen] = useState(false);
  const [spellModalOpen, setSpellModalOpen] = useState(false);
  const [customSpellModalOpen, setCustomSpellModalOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showCasterIfNonCaster, setShowCasterIfNonCaster] = useState(false);
  const [groupFilter, setGroupFilter] = useState<'all' | FeatureGroup>('all');
  const [spellFilter, setSpellFilter] = useState<SpellFilter>('all');
  const [spellQuery, setSpellQuery] = useState('');

  const upsertHomebrewFeature = useHomebrewStore((s) => s.upsertFeature);
  const upsertHomebrewSpell = useHomebrewStore((s) => s.upsertSpell);

  const race = getRaceById(character.raceId);
  const heritage = getSpecialHeritageById(character.specialHeritageId);
  const subrace = heritage ? undefined : getSubraceById(character.raceId, character.subraceId);
  const bg = getBackgroundById(character.backgroundId);

  const powerItems: {
    key: string;
    title: string;
    source: string;
    actionType: Exclude<ActionFilter, 'all'>;
    description: string;
    entry: CompendiumEntry | null;
    activeToggle?: { active: boolean; onToggle: () => void };
    removable?: () => void;
  }[] = [];

  for (const t of race?.traits ?? []) {
    powerItems.push({
      key: `race-${t.id}`,
      title: t.name,
      source: race?.name ?? 'Race',
      actionType: detectActionType(t.description, t.actionType),
      description: t.description,
      entry: lookupRuleEntry('race_trait', t.id, { raceId: character.raceId }),
    });
  }
  for (const t of (heritage?.traits ?? subrace?.traits) ?? []) {
    powerItems.push({
      key: `sub-${t.id}`,
      title: t.name,
      source: heritage?.name ?? subrace?.name ?? 'Heritage',
      actionType: detectActionType(t.description, t.actionType),
      description: t.description,
      entry: lookupRuleEntry('race_trait', t.id, {
        raceId: character.raceId,
        subraceId: character.subraceId,
        heritageId: character.specialHeritageId,
      }),
    });
  }

  for (const cEntry of character.classes) {
    const cls = getClassById(cEntry.classId);
    if (!cls) continue;
    for (const f of cls.features) {
      if (f.level <= cEntry.level) {
        powerItems.push({
          key: `cls-${cls.id}-${f.id}`,
          title: f.name,
          source: `${cls.name} Lv.${f.level}`,
          actionType: detectActionType(f.description),
          description: f.description,
          entry: lookupRuleEntry('class_feature', f.id, { classId: cls.id }),
        });
      }
    }
    const spec = cls.specializations.find((s) => s.id === cEntry.specializationId);
    if (spec) {
      for (const sf of spec.features) {
        if (sf.level <= cEntry.level) {
          powerItems.push({
            key: `spec-${spec.id}-${sf.id}`,
            title: sf.name,
            source: `${spec.name} Lv.${sf.level}`,
            actionType: detectActionType(sf.description),
            description: sf.description,
            entry: lookupRuleEntry('spec_feature', sf.id, { classId: cls.id, specId: spec.id }),
          });
        }
      }
    }
    for (const [listId, itemIds] of Object.entries(cEntry.selectedOptions ?? {})) {
      const listDef = cls.extraLists?.find((l) => l.id === listId);
      if (!listDef) continue;
      for (const itemId of itemIds) {
        const opt = listDef.items.find((i) => i.id === itemId);
        if (opt) {
          powerItems.push({
            key: `opt-${cls.id}-${listId}-${itemId}`,
            title: opt.name,
            source: listDef.name,
            actionType: detectActionType(opt.description),
            description: opt.description,
            entry: lookupRuleEntry('class_option', itemId, { classId: cls.id, listId }),
            removable: () =>
              onUpdate((prev) => ({
                ...prev,
                classes: prev.classes.map((ce) =>
                  ce.classId === cls.id
                    ? {
                        ...ce,
                        selectedOptions: {
                          ...ce.selectedOptions,
                          [listId]: (ce.selectedOptions?.[listId] ?? []).filter((x) => x !== itemId),
                        },
                      }
                    : ce
                ),
              })),
          });
        }
      }
    }
  }

  if (character.backgroundId === 'custom' && character.customBackground?.featureName) {
    powerItems.push({
      key: 'bg-custom',
      title: character.customBackground.featureName,
      source: `Custom Background: ${character.customBackground.name || 'Custom Background'}`,
      actionType: 'passive',
      description: character.customBackground.featureDescription || 'Custom background feature.',
      entry: null,
    });
  } else if (bg?.featureName) {
    powerItems.push({
      key: `bg-${bg.id}`,
      title: bg.featureName,
      source: `Background: ${bg.name}`,
      actionType: 'passive',
      description: bg.featureDescription ?? bg.description,
      entry: lookupRuleEntry('background', bg.id),
    });
  }

  for (const fid of character.featIds) {
    const feat = getFeatById(fid);
    if (feat) {
      powerItems.push({
        key: `feat-${fid}`,
        title: feat.name,
        source: `Feat (${feat.category.replace(/_/g, ' ')})`,
        actionType: detectActionType(feat.description),
        description: feat.description,
        entry: lookupRuleEntry('talent', fid),
        removable: () =>
          onUpdate((prev) => {
            const nextAsi = { ...prev.featAsiChoices };
            delete nextAsi[fid];
            return {
              ...prev,
              featIds: prev.featIds.filter((id) => id !== fid),
              featAsiChoices: nextAsi,
            };
          }),
      });
    }
  }

  for (const cf of character.customFeatures ?? []) {
    powerItems.push({
      key: `cfeat-${cf.id}`,
      title: cf.name,
      source: cf.source,
      actionType: cf.actionType ?? 'passive',
      description: cf.description,
      entry: lookupRuleEntry('custom', cf.id, {
        title: cf.name,
        subtitle: cf.source,
        description: cf.description,
      }),
      activeToggle: {
        active: cf.active !== false,
        onToggle: () =>
          onUpdate((prev) => ({
            ...prev,
            customFeatures: (prev.customFeatures ?? []).map((x) =>
              x.id === cf.id ? { ...x, active: x.active === false } : x
            ),
          })),
      },
      removable: () =>
        onUpdate((prev) => ({
          ...prev,
          customFeatures: (prev.customFeatures ?? []).filter((x) => x.id !== cf.id),
        })),
    });
  }

  for (const ct of character.customTraits ?? []) {
    powerItems.push({
      key: `ct-${ct.id}`,
      title: ct.title,
      source: ct.source || 'Custom',
      actionType: 'passive',
      description: ct.description,
      entry: lookupRuleEntry('custom', ct.id, {
        title: ct.title,
        subtitle: ct.source || 'Custom Trait',
        description: ct.description,
      }),
      removable: () =>
        onUpdate((prev) => ({
          ...prev,
          customTraits: (prev.customTraits ?? []).filter((x) => x.id !== ct.id),
        })),
    });
  }

  const filteredPowers = powerItems.filter((p) =>
    actionFilter === 'all' ? true : p.actionType === actionFilter
  );

  // Spellcasting & Granted Gear Spells
  const sc = derived.spellcasting;
  const knownSpells = character.knownSpellIds
    .map((id) => getSpellById(id))
    .filter((s): s is SpellDef => Boolean(s));
  const customSpells = character.customSpells ?? [];
  const hasAnySlots = Object.values(sc.spellSlotsMax).some((v) => v > 0) || sc.pactSlotsMax > 0;
  const hasAnySpells = knownSpells.length > 0 || customSpells.length > 0 || derived.grantedSpells.length > 0;
  const showFullSpellBlock = sc.hasSpellcasting || hasAnySlots || hasAnySpells || showCasterIfNonCaster;

  const handleToggleFeat = (feat: FeatDef, asiPick?: AbilityKey) => {
    onUpdate((prev) => {
      const exists = prev.featIds.includes(feat.id);
      if (exists) {
        const nextAsi = { ...prev.featAsiChoices };
        delete nextAsi[feat.id];
        return { ...prev, featIds: prev.featIds.filter((x) => x !== feat.id), featAsiChoices: nextAsi };
      }
      const nextAsi = { ...prev.featAsiChoices };
      if (feat.asiOptions && asiPick) {
        nextAsi[feat.id] = { [asiPick]: feat.asiOptions.amount };
      }
      return { ...prev, featIds: [...prev.featIds, feat.id], featAsiChoices: nextAsi };
    });
  };

  const handleToggleClassOpt = (classId: string, listId: string, itemId: string) => {
    onUpdate((prev) => ({
      ...prev,
      classes: prev.classes.map((ce) => {
        if (ce.classId !== classId) return ce;
        const cur = ce.selectedOptions?.[listId] ?? [];
        return {
          ...ce,
          selectedOptions: {
            ...ce.selectedOptions,
            [listId]: cur.includes(itemId) ? cur.filter((x) => x !== itemId) : [...cur, itemId],
          },
        };
      }),
    }));
  };

  const handleToggleSpell = (sp: SpellDef) => {
    onUpdate((prev) => {
      const exists = prev.knownSpellIds.includes(sp.id);
      return {
        ...prev,
        knownSpellIds: exists ? prev.knownSpellIds.filter((id) => id !== sp.id) : [...prev.knownSpellIds, sp.id],
        preparedSpellIds: exists ? prev.preparedSpellIds.filter((id) => id !== sp.id) : [...prev.preparedSpellIds, sp.id],
      };
    });
  };

  const handleSaveCustomFeature = (feat: CustomFeatureEntry, saveToHb: boolean) => {
    if (saveToHb) void upsertHomebrewFeature(feat);
    onUpdate((prev) => ({
      ...prev,
      customFeatures: [...(prev.customFeatures ?? []), feat],
    }));
  };

  const handleSaveCustomSpell = (sp: CustomSpellEntry, saveToHb: boolean) => {
    if (saveToHb) void upsertHomebrewSpell(sp);
    onUpdate((prev) => ({
      ...prev,
      customSpells: [...(prev.customSpells ?? []), sp],
    }));
  };

  const handleCastStandardOrCustom = (level: number, concentration: boolean, spellName: string) => {
    onUpdate((prev) => {
      const patch: Partial<CharacterState> = {};
      if (concentration) patch.concentratingSpellName = spellName;
      if (level > 0) {
        const maxForLvl = sc.spellSlotsMax[level] ?? 0;
        const usedForLvl = prev.spellSlotsUsed[level] ?? 0;
        if (maxForLvl > usedForLvl) {
          patch.spellSlotsUsed = { ...prev.spellSlotsUsed, [level]: usedForLvl + 1 };
        } else if (sc.pactSlotsMax > prev.pactSlotsUsed && sc.pactSlotLevel >= level) {
          patch.pactSlotsUsed = prev.pactSlotsUsed + 1;
        }
      }
      return { ...prev, ...patch };
    });
  };

  const handleCastGrantedSpell = (gsItem: DerivedCharacterStats['grantedSpells'][number]) => {
    onUpdate((prev) => {
      const nextItems = (prev.customItems ?? []).map((item) => {
        if (item.id !== gsItem.sourceItemId) return item;
        let nextCharges = item.charges;
        if (gsItem.entry.chargeCost && item.charges) {
          nextCharges = {
            ...item.charges,
            current: Math.max(0, item.charges.current - gsItem.entry.chargeCost),
          };
        }
        const nextGranted = item.grantedSpells?.map((gs) => {
          if (gs.id !== gsItem.entry.id || typeof gs.usesRemaining !== 'number') return gs;
          return { ...gs, usesRemaining: Math.max(0, gs.usesRemaining - 1) };
        });
        return {
          ...item,
          ...(nextCharges ? { charges: nextCharges } : {}),
          ...(nextGranted ? { grantedSpells: nextGranted } : {}),
        };
      });
      return {
        ...prev,
        customItems: nextItems,
        ...(gsItem.concentration ? { concentratingSpellName: gsItem.spellName } : {}),
      };
    });
  };

  const featureGroup = (key: string): FeatureGroup => {
    if (key.startsWith('race-') || key.startsWith('sub-')) return 'race';
    if (key.startsWith('cls-') || key.startsWith('spec-') || key.startsWith('opt-')) return 'class';
    if (key.startsWith('feat-')) return getFeatById(key.slice(5))?.category === 'talent_feat' ? 'talent' : 'feat';
    return 'other';
  };
  const groupCounts = powerItems.reduce<Record<FeatureGroup, number>>(
    (acc, p) => ({ ...acc, [featureGroup(p.key)]: acc[featureGroup(p.key)] + 1 }),
    { class: 0, race: 0, feat: 0, talent: 0, other: 0 }
  );
  const GROUP_ORDER: FeatureGroup[] = ['class', 'race', 'feat', 'talent', 'other'];
  const visiblePowers = filteredPowers
    .filter((p) => groupFilter === 'all' || featureGroup(p.key) === groupFilter)
    .sort((a, b) => GROUP_ORDER.indexOf(featureGroup(a.key)) - GROUP_ORDER.indexOf(featureGroup(b.key)));
  const talents = character.featIds.map((id) => getFeatById(id)).filter((f): f is FeatDef => f?.category === 'talent_feat');

  const spellRows: SpellRow[] = [
    ...knownSpells.map((sp) => ({
      id: sp.id,
      name: sp.name,
      level: sp.level,
      school: sp.school,
      castingTime: sp.castingTime,
      range: sp.range,
      concentration: sp.concentration,
      ritual: sp.ritual,
      description: sp.description,
      meta: `${sp.components} · ${sp.duration}`,
      std: sp,
    })),
    ...customSpells.map((csp) => ({
      id: csp.id,
      name: csp.name,
      level: csp.level,
      school: 'Custom',
      castingTime: csp.castingTime ?? '—',
      range: csp.range ?? '—',
      concentration: csp.concentration,
      ritual: false,
      description: csp.description,
      meta: '',
      custom: csp,
    })),
  ];
  const levelsPresent = [...new Set(spellRows.map((r) => r.level))].sort((a, b) => a - b);
  const query = spellQuery.trim().toLowerCase();
  const shownSpells = spellRows.filter((r) => {
    if (query && !r.name.toLowerCase().includes(query)) return false;
    if (spellFilter === 'all') return true;
    if (spellFilter === 'prepared') return r.level === 0 || Boolean(r.custom) || character.preparedSpellIds.includes(r.id);
    return r.level === spellFilter;
  });
  const highestSlot = Math.max(0, ...[1, 2, 3, 4, 5, 6, 7, 8, 9].filter((l) => (sc.spellSlotsMax[l] ?? 0) > 0));
  // Show the unlocked levels plus up to two upcoming (locked) ones, so the row reads like the design.
  const slotLevels =
    highestSlot === 0 ? [] : [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((l) => l <= Math.min(9, Math.max(4, highestSlot + 1)) && l <= highestSlot + 2);
  const castingMod = sc.primaryAbility ? derived.modifiers[sc.primaryAbility] : undefined;

  const scOverride = (key: 'spellSaveDc' | 'spellAttackBonus', label: string, value: number) => (
    <OverridePopover
      compact
      label={label}
      computedValue={value}
      overrideValue={character.manualOverrides[key]}
      onSetOverride={(v) => onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, [key]: v } }))}
      onClearOverride={() =>
        onUpdate((prev) => {
          const next = { ...prev.manualOverrides };
          delete next[key];
          return { ...prev, manualOverrides: next };
        })
      }
    />
  );

  const linkBtn = 'no-print inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline';

  return (
    <SheetPaperFrame
      modals={
        <>
          <FeatPickerModal
            open={featModalOpen}
            character={character}
            onClose={() => setFeatModalOpen(false)}
            onToggleFeat={handleToggleFeat}
          />
          <ClassOptionPickerModal
            open={optModalOpen}
            character={character}
            onClose={() => setOptModalOpen(false)}
            onToggleOption={handleToggleClassOpt}
          />
          <CustomFeatureModal
            open={customFeatModalOpen}
            onClose={() => setCustomFeatModalOpen(false)}
            onSave={handleSaveCustomFeature}
          />
          <SpellPickerModal
            open={spellModalOpen}
            character={character}
            onClose={() => setSpellModalOpen(false)}
            onToggleSpell={handleToggleSpell}
          />
          <CustomSpellModal
            open={customSpellModalOpen}
            onClose={() => setCustomSpellModalOpen(false)}
            onSave={handleSaveCustomSpell}
          />
        </>
      }
    >
      <div className="sheet-cols-2">
        {/* ------------------------------------------------ Main column */}
        <div className="sheet-col">
          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Spellcasting" />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <PowerTile
                label="Casting Ability"
                value={sc.primaryAbility ? sc.primaryAbility.toUpperCase() : '—'}
                suffix={castingMod !== undefined ? `${formatSigned(castingMod)} modifier` : undefined}
              />
              <PowerTile
                label="Spell Attack"
                value={typeof sc.spellAttackBonus === 'number' ? formatSigned(sc.spellAttackBonus) : '—'}
                suffix="to hit"
                corner={sc.hasSpellcasting ? scOverride('spellAttackBonus', 'Spell Attack Bonus', sc.spellAttackBonus ?? 0) : undefined}
                onClick={
                  typeof sc.spellAttackBonus === 'number'
                    ? () => {
                        const r = rollD20WithState(sc.spellAttackBonus!, 'normal');
                        onRoll('Spell Attack', r.detail, r.total, r.advState, r.natFlag);
                      }
                    : undefined
                }
              />
              <PowerTile
                label="Spell Save DC"
                value={sc.spellSaveDc ?? '—'}
                suffix={sc.primaryAbility ? `8 + PB + ${sc.primaryAbility.toUpperCase()}` : undefined}
                corner={sc.hasSpellcasting ? scOverride('spellSaveDc', 'Spell Save DC', sc.spellSaveDc ?? 10) : undefined}
              />
              <PowerTile label="Racial Trait DC" value={sc.racialTraitDc} suffix="traits" />
            </div>
          </section>

          {!showFullSpellBlock ? (
            <div className="sheet-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
              <span className="text-[13px] text-text-muted">
                No spellcasting for this class. Add a spell if a feat, item or story grants one.
              </span>
              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setShowCasterIfNonCaster(true);
                    setSpellModalOpen(true);
                  }}
                  className="wow-btn-secondary text-[13px]"
                >
                  <Plus className="h-3.5 w-3.5" /> Spell
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowCasterIfNonCaster(true);
                    setCustomSpellModalOpen(true);
                  }}
                  className="wow-btn-secondary text-[13px]"
                >
                  <Sparkles className="h-3.5 w-3.5" /> Custom spell
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Concentration */}
              <div
                className={`flex items-center gap-3 rounded-md border px-4 py-2.5 ${
                  character.concentratingSpellName ? 'border-accent bg-accent-soft' : 'border-dashed border-border-strong'
                }`}
              >
                <Brain className={`h-4 w-4 shrink-0 ${character.concentratingSpellName ? 'text-accent-text' : 'text-text-muted'}`} />
                <span className="shrink-0 text-[13px] text-text-muted">
                  {character.concentratingSpellName ? 'Concentrating on' : 'Not concentrating'}
                </span>
                <input
                  type="text"
                  aria-label="Concentration spell"
                  value={character.concentratingSpellName ?? ''}
                  onChange={(e) => onUpdate((prev) => ({ ...prev, concentratingSpellName: e.target.value || undefined }))}
                  placeholder="Type a spell…"
                  className="bare-input min-w-0 flex-1 px-1.5 py-0.5 text-[13px] font-semibold text-accent-text placeholder:font-normal placeholder:text-text-muted"
                />
                {character.concentratingSpellName && (
                  <button
                    type="button"
                    onClick={() => onUpdate((prev) => ({ ...prev, concentratingSpellName: undefined }))}
                    className="no-print inline-flex items-center gap-1 rounded-md border border-accent px-2.5 py-1 text-xs font-medium text-accent-text hover:bg-surface"
                  >
                    <X className="h-3 w-3" /> End
                  </button>
                )}
              </div>

              {/* Spell slots */}
              {(highestSlot > 0 || sc.pactSlotsMax > 0) && (
                <section className="space-y-3.5">
                  <GrimoireSectionHeader title="Spell Slots" />
                  <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                    {slotLevels.map((lvl) => {
                      const max = sc.spellSlotsMax[lvl] ?? 0;
                      if (max === 0) {
                        return (
                          <div key={lvl} className="rounded-md border border-dashed border-border-strong px-3.5 py-3">
                            <div className="flex items-center justify-between">
                              <span className="tile-label">{ordinal(lvl)} Level</span>
                              <span className="text-text-muted">—</span>
                            </div>
                            <div className="mt-2 text-[11px] text-text-muted">Not yet unlocked</div>
                          </div>
                        );
                      }
                      const used = Math.min(max, character.spellSlotsUsed[lvl] ?? 0);
                      const remaining = Math.max(0, max - used);
                      return (
                        <div key={lvl} className="sheet-card px-3.5 py-3">
                          <div className="flex items-center justify-between">
                            <span className="tile-label">{ordinal(lvl)} Level</span>
                            <span className="text-[13px] font-semibold text-text">
                              {remaining} / {max}
                            </span>
                          </div>
                          <div className="mt-2.5 flex flex-wrap gap-2 pl-0.5">
                            {Array.from({ length: max }).map((_, idx) => {
                              const available = idx < remaining;
                              return (
                                <button
                                  key={idx}
                                  type="button"
                                  aria-label={`Level ${lvl} slot ${idx + 1} ${available ? 'available' : 'spent'}`}
                                  onClick={() =>
                                    onUpdate((prev) => {
                                      const curUsed = prev.spellSlotsUsed[lvl] ?? 0;
                                      const nextUsed = available ? Math.min(max, curUsed + 1) : Math.max(0, curUsed - 1);
                                      return { ...prev, spellSlotsUsed: { ...prev.spellSlotsUsed, [lvl]: nextUsed } };
                                    })
                                  }
                                  className="pip-diamond"
                                  data-on={available}
                                />
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                    {sc.pactSlotsMax > 0 && (
                      <div className="sheet-card px-3.5 py-3">
                        <div className="flex items-center justify-between">
                          <span className="tile-label">Pact · Lv {sc.pactSlotLevel}</span>
                          <span className="text-[13px] font-semibold text-text">
                            {Math.max(0, sc.pactSlotsMax - character.pactSlotsUsed)} / {sc.pactSlotsMax}
                          </span>
                        </div>
                        <div className="mt-2.5 flex flex-wrap gap-2 pl-0.5">
                          {Array.from({ length: sc.pactSlotsMax }).map((_, idx) => {
                            const available = idx < sc.pactSlotsMax - character.pactSlotsUsed;
                            return (
                              <button
                                key={idx}
                                type="button"
                                aria-label={`Pact slot ${idx + 1}`}
                                onClick={() =>
                                  onUpdate((prev) => ({
                                    ...prev,
                                    pactSlotsUsed: available
                                      ? Math.min(sc.pactSlotsMax, prev.pactSlotsUsed + 1)
                                      : Math.max(0, prev.pactSlotsUsed - 1),
                                  }))
                                }
                                className="pip-diamond"
                                data-on={available}
                              />
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}

              {/* Spellbook */}
              <section className="space-y-3.5">
                <GrimoireSectionHeader
                  title="Spellbook"
                  rightSlot={
                    <>
                      <div className="seg no-print">
                        {(['all', 'prepared', ...levelsPresent] as SpellFilter[]).map((f) => (
                          <button
                            key={String(f)}
                            type="button"
                            aria-pressed={spellFilter === f}
                            onClick={() => setSpellFilter(f)}
                            className="seg-item"
                          >
                            {f === 'all' ? 'All' : f === 'prepared' ? 'Prepared' : f === 0 ? 'Cantrips' : ordinal(f)}
                          </button>
                        ))}
                      </div>
                      <label className="no-print relative">
                        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                        <input
                          type="search"
                          value={spellQuery}
                          onChange={(e) => setSpellQuery(e.target.value)}
                          placeholder="Search spells…"
                          aria-label="Search spells"
                          className="wow-input h-[34px] w-48 pl-8 pr-2.5 text-[13px]"
                        />
                      </label>
                    </>
                  }
                />
                <div className="no-print -mt-1 flex justify-end gap-3">
                  <button type="button" onClick={() => setSpellModalOpen(true)} className={linkBtn}>
                    <Plus className="h-3 w-3" /> Add spell
                  </button>
                  <button type="button" onClick={() => setCustomSpellModalOpen(true)} className={linkBtn}>
                    <Sparkles className="h-3 w-3" /> Custom spell
                  </button>
                </div>

                <div className="overflow-hidden rounded-md border border-border">
                  {shownSpells.length === 0 && (
                    <p className="px-3.5 py-3 text-[13px] text-text-muted">
                      {spellRows.length === 0 ? 'No spells yet. Add spells from the Compendium or create a custom one.' : 'No spells match.'}
                    </p>
                  )}
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => {
                    const rows = shownSpells.filter((r) => r.level === lvl);
                    if (rows.length === 0) return null;
                    return (
                      <div key={lvl}>
                        <div className="tile-label border-b border-border bg-surface-2 px-3.5 py-2.5 text-accent-text first:border-t-0">
                          {lvl === 0 ? 'Cantrips' : `${ordinal(lvl)} Level`}
                        </div>
                        {rows.map((row) => {
                          const prepared = row.level === 0 || character.preparedSpellIds.includes(row.id);
                          const expanded = expandedId === row.id;
                          const cast = () => handleCastStandardOrCustom(row.level, row.concentration, row.name);
                          const remove = () =>
                            row.std
                              ? handleToggleSpell(row.std)
                              : onUpdate((prev) => ({
                                  ...prev,
                                  customSpells: (prev.customSpells ?? []).filter((x) => x.id !== row.id),
                                }));
                          return (
                            <div key={row.id} className="border-b border-border bg-surface last:border-b-0">
                              <div className="grid grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-3 px-3.5 py-2.5 text-[13px] md:grid-cols-[18px_minmax(0,1fr)_110px_80px_70px_auto]">
                                {row.level > 0 && row.std ? (
                                  <button
                                    type="button"
                                    aria-label={`${row.name} prepared`}
                                    aria-pressed={prepared}
                                    title={prepared ? 'Prepared' : 'Not prepared'}
                                    onClick={() =>
                                      onUpdate((prev) => ({
                                        ...prev,
                                        preparedSpellIds: prepared
                                          ? prev.preparedSpellIds.filter((id) => id !== row.id)
                                          : [...prev.preparedSpellIds, row.id],
                                      }))
                                    }
                                    className={prepared ? 'text-accent-text' : 'text-text-muted hover:text-text'}
                                  >
                                    {prepared ? <SquareCheck className="h-4 w-4" /> : <Square className="h-4 w-4" />}
                                  </button>
                                ) : (
                                  <SquareCheck className="h-4 w-4 text-accent-text" aria-hidden="true" />
                                )}
                                <span className="flex min-w-0 items-center gap-1.5">
                                  {row.std ? (
                                    <RuleTrigger
                                      entry={lookupRuleEntry('spell', row.id)}
                                      actions={[
                                        { label: row.level > 0 ? `Cast (Level ${row.level})` : 'Cast Cantrip', variant: 'primary', onClick: cast },
                                        { label: 'Remove from Grimoire', variant: 'danger', onClick: remove },
                                      ]}
                                      className="min-w-0"
                                    >
                                      <span className="block truncate font-semibold text-text hover:text-accent-text">{row.name}</span>
                                    </RuleTrigger>
                                  ) : (
                                    <span className="truncate font-semibold text-text">{row.name}</span>
                                  )}
                                  {row.concentration && <SpellTag title="Concentration">C</SpellTag>}
                                  {row.ritual && <SpellTag title="Ritual">R</SpellTag>}
                                </span>
                                <span className="hidden truncate text-text-muted md:block">{row.school}</span>
                                <span className="hidden truncate text-text-muted md:block">{shortTime(row.castingTime)}</span>
                                <span className="hidden truncate text-text-muted md:block">{row.range}</span>
                                <span className="no-print flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={cast}
                                    className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium ${
                                      expanded ? 'border-accent bg-accent text-on-accent' : 'border-border-strong text-text hover:bg-surface-2'
                                    }`}
                                  >
                                    <WandSparkles className="h-3 w-3" /> Cast
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={expanded ? `Collapse ${row.name}` : `Expand ${row.name}`}
                                    aria-expanded={expanded}
                                    onClick={() => setExpandedId(expanded ? null : row.id)}
                                    className="rounded p-0.5 text-text-muted hover:text-text"
                                  >
                                    {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                                  </button>
                                </span>
                              </div>
                              {expanded && (
                                <div className="space-y-2 px-3.5 pb-3 text-[13px] leading-relaxed text-text-muted">
                                  <p>{row.description}</p>
                                  <div className="flex flex-wrap items-center gap-2 text-xs">
                                    {row.meta && <span>{row.meta}</span>}
                                    {row.custom?.attackRoll && typeof sc.spellAttackBonus === 'number' && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const r = rollD20WithState(sc.spellAttackBonus!, 'normal');
                                          onRoll(`${row.name} Attack`, r.detail, r.total, r.advState, r.natFlag);
                                        }}
                                        className="rounded border border-border px-2 py-0.5 font-semibold text-text hover:border-border-strong"
                                      >
                                        Attack {formatSigned(sc.spellAttackBonus)}
                                      </button>
                                    )}
                                    {row.custom?.damageFormula && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const d = rollDamageString(row.custom!.damageFormula!);
                                          onRoll(`${row.name} Damage`, `${d.detail} (${row.custom!.damageType ?? 'Magic'})`, d.total);
                                        }}
                                        className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 font-semibold text-accent-text hover:border-border-strong"
                                      >
                                        <Dices className="h-3 w-3" /> {row.custom.damageFormula}
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={remove}
                                      className="no-print ml-auto inline-flex items-center gap-1 text-text-muted hover:text-danger"
                                    >
                                      <Trash2 className="h-3 w-3" /> Remove
                                    </button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </section>
            </>
          )}
        </div>

        {/* ------------------------------------------------ Side column */}
        <div className="sheet-col">
          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Features, Feats & Traits" />
            <div className="no-print flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: `All ${powerItems.length}` },
                  { id: 'class', label: 'Class', n: groupCounts.class },
                  { id: 'race', label: 'Race', n: groupCounts.race },
                  { id: 'feat', label: 'Feats', n: groupCounts.feat },
                  { id: 'talent', label: 'Talents', n: groupCounts.talent },
                  { id: 'other', label: 'Other', n: groupCounts.other },
                ] as { id: 'all' | FeatureGroup; label: string; n?: number }[]
              )
                .filter((f) => f.id === 'all' || (f.n ?? 0) > 0)
                .map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    aria-pressed={groupFilter === f.id}
                    onClick={() => setGroupFilter(f.id)}
                    className={`rounded-full border px-2.5 py-1 text-xs ${
                      groupFilter === f.id ? 'border-accent bg-accent-soft font-semibold text-accent-text' : 'border-border text-text-muted hover:text-text'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              <select
                aria-label="Filter by action type"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value as ActionFilter)}
                className="ml-auto h-7 rounded-full border border-border bg-transparent px-2 text-xs text-text-muted"
              >
                <option value="all">Any action</option>
                <option value="action">Action</option>
                <option value="bonus_action">Bonus action</option>
                <option value="reaction">Reaction</option>
                <option value="passive">Passive</option>
              </select>
            </div>
            <div className="no-print flex flex-wrap gap-3">
              <button type="button" onClick={() => setFeatModalOpen(true)} className={linkBtn}>
                <Plus className="h-3 w-3" /> Feat
              </button>
              <button type="button" onClick={() => setOptModalOpen(true)} className={linkBtn}>
                <Plus className="h-3 w-3" /> Class option
              </button>
              <button type="button" onClick={() => setCustomFeatModalOpen(true)} className={linkBtn}>
                <Plus className="h-3 w-3" /> Custom feature
              </button>
            </div>
            <div className="space-y-3">
              {visiblePowers.length === 0 && <p className="text-[13px] text-text-muted">Nothing here yet.</p>}
              {visiblePowers.map((item) => (
                <div key={item.key} className="sheet-card px-3.5 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <RuleTrigger
                        entry={item.entry}
                        actions={item.removable ? [{ label: 'Remove from Hero', variant: 'danger', onClick: item.removable }] : undefined}
                      >
                        <span className="text-[13px] font-semibold text-text hover:text-accent-text">{item.title}</span>
                      </RuleTrigger>
                      <div className="text-[11px] text-accent-text">
                        {GROUP_LABEL[featureGroup(item.key)]} · {item.source}
                      </div>
                    </div>
                    <div className="no-print flex shrink-0 items-center gap-1.5">
                      {item.activeToggle && (
                        <button
                          type="button"
                          onClick={item.activeToggle.onToggle}
                          aria-pressed={item.activeToggle.active}
                          className={`rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                            item.activeToggle.active ? 'border-accent text-accent-text' : 'border-border text-text-muted'
                          }`}
                        >
                          {item.activeToggle.active ? 'On' : 'Off'}
                        </button>
                      )}
                      {item.removable && (
                        <button
                          type="button"
                          onClick={item.removable}
                          aria-label={`Remove ${item.title}`}
                          className="rounded p-0.5 text-text-muted hover:text-danger"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-text-muted">{item.description}</p>
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Talents" />
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {talents.map((t) => (
                <RuleTrigger key={t.id} entry={lookupRuleEntry('talent', t.id)} className="block">
                  <span className="flex h-full flex-col items-center gap-1.5 rounded-md border border-accent px-1.5 py-2.5 text-center hover:bg-accent-soft">
                    <Star className="h-4 w-4 text-accent-text" />
                    <span className="text-[11px] font-semibold leading-tight text-text">{t.name}</span>
                  </span>
                </RuleTrigger>
              ))}
              <button
                type="button"
                onClick={() => setFeatModalOpen(true)}
                className="no-print flex flex-col items-center gap-1.5 rounded-md border border-dashed border-border-strong px-1.5 py-2.5 text-center text-text-muted hover:text-text"
              >
                <Plus className="h-4 w-4" />
                <span className="text-[11px] leading-tight">Add talent</span>
              </button>
            </div>
          </section>

          {derived.grantedSpells.length > 0 && (
            <section className="space-y-3.5">
              <GrimoireSectionHeader title="Granted by Gear" />
              {derived.grantedSpells.map((gs) => {
                const atk = gs.fixedAttackBonus ?? (gs.attackRoll ? sc.spellAttackBonus : undefined);
                const dc = gs.fixedSaveDc ?? sc.spellSaveDc;
                return (
                  <div
                    key={`${gs.sourceItemId}-${gs.entry.id}`}
                    className={`flex items-start gap-3 rounded-md border-[1.5px] bg-surface px-3.5 py-3 ${rarityBorderClass(gs.sourceRarity)}`}
                  >
                    <WandSparkles className={`mt-0.5 h-4 w-4 shrink-0 ${rarityTextClass(gs.sourceRarity)}`} />
                    <div className="min-w-0 flex-1">
                      <div className={`text-[13px] font-semibold ${rarityTextClass(gs.sourceRarity)}`}>{gs.spellName}</div>
                      <div className="text-[11px] text-text-muted">
                        {[
                          `from ${gs.sourceItemName}`,
                          gs.spellLevel === 0 ? 'cantrip' : `level ${gs.spellLevel}`,
                          typeof gs.fixedAttackBonus === 'number' ? `Fixed Attack: ${formatSigned(gs.fixedAttackBonus)}` : null,
                          typeof gs.fixedSaveDc === 'number'
                            ? `Fixed Save DC: ${gs.fixedSaveDc}`
                            : dc !== undefined
                              ? `Spell DC ${dc}`
                              : null,
                          gs.entry.chargeCost ? `${gs.entry.chargeCost} charge(s)` : null,
                          typeof gs.entry.usesRemaining === 'number'
                            ? `${gs.entry.usesRemaining} / ${gs.entry.usesMax}${gs.entry.recharge ? ` · ${gs.entry.recharge}` : ''}`
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </div>
                      {gs.description && <p className="mt-1 line-clamp-2 text-xs text-text-muted">{gs.description}</p>}
                      <div className="no-print mt-2 flex flex-wrap items-center gap-1.5">
                        {typeof atk === 'number' && (
                          <button
                            type="button"
                            onClick={() => {
                              const r = rollD20WithState(atk, 'normal');
                              onRoll(`${gs.spellName} Attack`, r.detail, r.total, r.advState, r.natFlag);
                            }}
                            className="rounded border border-border px-2 py-0.5 text-[11px] font-semibold text-text hover:border-border-strong"
                          >
                            Attack {formatSigned(atk)}
                          </button>
                        )}
                        {gs.damageFormula && (
                          <button
                            type="button"
                            onClick={() => {
                              const dmg = rollDamageString(gs.damageFormula!);
                              onRoll(`${gs.spellName} Roll`, `${dmg.detail} (${gs.damageType ?? 'Magic'})`, dmg.total);
                            }}
                            className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 text-[11px] font-semibold text-accent-text hover:border-border-strong"
                          >
                            <Dices className="h-3 w-3" /> {gs.damageFormula}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCastGrantedSpell(gs)}
                          className="inline-flex items-center gap-1 rounded border border-border-strong px-2 py-0.5 text-[11px] font-medium text-text hover:bg-surface-2"
                        >
                          <WandSparkles className="h-3 w-3" /> Cast
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          )}
        </div>
      </div>
    </SheetPaperFrame>
  );
}

type FeatureGroup = 'class' | 'race' | 'feat' | 'talent' | 'other';
const GROUP_LABEL: Record<FeatureGroup, string> = {
  class: 'Class',
  race: 'Race',
  feat: 'Feat',
  talent: 'Talent',
  other: 'Other',
};

type SpellFilter = 'all' | 'prepared' | number;

type SpellRow = {
  id: string;
  name: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  concentration: boolean;
  ritual: boolean;
  description: string;
  meta: string;
  std?: SpellDef;
  custom?: CustomSpellEntry;
};

function ordinal(n: number): string {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

function shortTime(castingTime: string): string {
  return castingTime.replace(/bonus action/i, 'bonus').replace(/minutes?/i, 'min');
}

function SpellTag({ children, title }: { children: React.ReactNode; title: string }) {
  return (
    <span
      title={title}
      className="inline-flex h-4 min-w-4 items-center justify-center rounded-sm border border-border-strong px-0.5 text-[9px] font-bold text-text-muted"
    >
      {children}
    </span>
  );
}

function PowerTile({
  label,
  value,
  suffix,
  corner,
  onClick,
}: {
  label: string;
  value: React.ReactNode;
  suffix?: string;
  corner?: React.ReactNode;
  onClick?: () => void;
}) {
  const valueEl = <span className="text-[30px] font-bold leading-none text-text">{value}</span>;
  return (
    <div className="group sheet-card relative flex flex-col gap-2 px-3.5 py-3">
      <span className="tile-label">{label}</span>
      <div className="flex min-w-0 items-baseline gap-2">
        {onClick ? (
          <button type="button" onClick={onClick} title={`Roll ${label.toLowerCase()}`} className="hover:[&>span]:text-accent-text">
            {valueEl}
          </button>
        ) : (
          valueEl
        )}
        {suffix && <span className="min-w-0 truncate text-[11px] text-text-muted">{suffix}</span>}
      </div>
      {corner && <div className="absolute right-1.5 top-1.5">{corner}</div>}
    </div>
  );
}
