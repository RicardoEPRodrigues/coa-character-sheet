import { useState } from 'react';
import { BookOpen, Dices, Flame, Plus, Sparkles, Trash2 } from 'lucide-react';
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
import { getClassCrestRelPath, getRaceCrestRelPath, resolveImageUrl, WOW_UI_ASSET_PATHS } from '../../themes/assetResolver.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import {
  formatSigned,
  rarityTextClass,
  rollD20WithState,
  rollDamageString,
  type AdvState,
} from '../../components/shared/sheetUtils.js';
import { RuleTrigger } from '../../components/compendium/RuleTooltip.js';
import { OverridePopover } from '../../components/sheet/OverridePopover.js';
import { ClassOptionPickerModal, FeatPickerModal, SpellPickerModal } from '../../components/sheet/SheetModals.js';
import { CustomFeatureModal, CustomSpellModal } from '../../components/homebrew/CustomPowerModals.js';
import { BannerCornerFiligree, GrimoireIcon, GrimoireSectionHeader, SheetPaperFrame, WowBannerFiligree, WowIconSlot } from '../../components/sheet/SheetOrnaments.js';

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

  const raceCrest = getRaceCrestRelPath(
    character.raceId,
    character.subraceId,
    character.specialHeritageId
  );
  const primaryClassId = character.classes[0]?.classId ?? 'warrior';
  const classCrest = getClassCrestRelPath(primaryClassId);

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
      {/* Page 3 Header + Spellcasting Metrics — Class Accent Layer */}
      <div className="sheet-header-grid">
        <div className="relative flex flex-col justify-center overflow-hidden rounded-lg border-2 border-ornament bg-banner px-4 py-3 text-banner-ink shadow-md">
          <BannerCornerFiligree />
          <WowBannerFiligree />
          <div className="pointer-events-none absolute -right-2 top-1/2 -translate-y-1/2 opacity-[var(--watermark-opacity)]">
            <CrestImage
              relPath={classCrest}
              fallbackKey={primaryClassId === 'evoker' ? 'evoker' : 'default'}
              alt=""
              className="h-24 w-24 object-contain"
            />
          </div>
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] bg-class-vibrant opacity-90" />
          <div className="relative z-10 flex items-center gap-3 rounded border border-ornament/60 px-3 py-2">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center">
              <img
                src={resolveImageUrl(WOW_UI_ASSET_PATHS.portraitRing)}
                alt=""
                aria-hidden="true"
                className="grimoire-only pointer-events-none absolute inset-0 z-0 h-full w-full object-contain"
              />
              <div className="relative z-10 flex h-10 w-10 items-center justify-center overflow-hidden rounded-full border border-ornament/75 bg-chrome p-1 shadow-sm">
                <CrestImage
                  relPath={classCrest}
                  fallbackKey={primaryClassId === 'evoker' ? 'evoker' : 'default'}
                  alt={primaryClassId}
                  className="h-7 w-7 object-contain"
                />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              <div className="wow-text-shadow flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-banner-ink/90">
                <span className="inline-block h-2 w-2 rounded-full bg-class-vibrant" />
                <span>PAGE 3 · POWERS, FEATS &amp; SPELLCASTING</span>
              </div>
              <div className="font-sheet-serif wow-text-shadow mt-0.5 truncate text-2xl font-bold uppercase tracking-wide">
                {sc.castingClasses.join(' / ') || 'Martial Abilities & Innate Powers'}
              </div>
            </div>
          </div>
        </div>

        <div className="sheet-card grid grid-cols-2 gap-3 rounded-lg border-t-[3px] border-t-class-vibrant p-3 sm:grid-cols-4">
          <div className="flex flex-col items-center justify-center rounded-md border border-border-subtle bg-canvas p-2.5 text-center">
            <div className="font-sheet-serif text-2xl font-bold uppercase text-class-ink sm:text-3xl">
              {sc.primaryAbility ? sc.primaryAbility.toUpperCase() : '—'}
            </div>
            <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">CASTING ABILITY</div>
          </div>

          <div className="relative flex flex-col items-center justify-center rounded-md border border-border-subtle bg-canvas p-2.5 text-center">
            {sc.hasSpellcasting && (
              <div className="absolute right-1.5 top-1.5">
                <OverridePopover
                  compact
                  label="Spell Save DC"
                  computedValue={sc.spellSaveDc ?? 10}
                  overrideValue={character.manualOverrides.spellSaveDc}
                  onSetOverride={(v) =>
                    onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, spellSaveDc: v } }))
                  }
                  onClearOverride={() =>
                    onUpdate((prev) => {
                      const next = { ...prev.manualOverrides };
                      delete next.spellSaveDc;
                      return { ...prev, manualOverrides: next };
                    })
                  }
                />
              </div>
            )}
            <div className="font-sheet-serif text-2xl font-bold text-ink sm:text-3xl">{sc.spellSaveDc ?? '—'}</div>
            <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">SPELL SAVE DC</div>
          </div>

          <div className="relative flex flex-col items-center justify-center rounded-md border border-border-subtle bg-canvas p-2.5 text-center">
            {sc.hasSpellcasting && (
              <div className="absolute right-1.5 top-1.5">
                <OverridePopover
                  compact
                  label="Spell Attack Bonus"
                  computedValue={sc.spellAttackBonus ?? 0}
                  overrideValue={character.manualOverrides.spellAttackBonus}
                  onSetOverride={(v) =>
                    onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, spellAttackBonus: v } }))
                  }
                  onClearOverride={() =>
                    onUpdate((prev) => {
                      const next = { ...prev.manualOverrides };
                      delete next.spellAttackBonus;
                      return { ...prev, manualOverrides: next };
                    })
                  }
                />
              </div>
            )}
            <div className="font-sheet-serif text-2xl font-bold text-ink sm:text-3xl">
              {typeof sc.spellAttackBonus === 'number' ? formatSigned(sc.spellAttackBonus) : '—'}
            </div>
            <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">SPELL ATTACK BONUS</div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-md border border-border-subtle bg-canvas p-2.5 text-center">
            <div className="font-sheet-serif text-2xl font-bold text-ink sm:text-3xl">{sc.racialTraitDc}</div>
            <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">RACIAL TRAIT DC</div>
          </div>
        </div>
      </div>

      {/* SECTION 1: FEATURES, FEATS, TALENTS, RACIAL TRAITS & CLASS OPTIONS */}
      <div className="sheet-card space-y-3 rounded-xl border-t-[3px] border-t-class-vibrant p-4">
        <GrimoireSectionHeader
          title={`FEATURES, FEATS, TRAITS & CLASS OPTIONS (${filteredPowers.length})`}
          icon="star"
          align="split"
          accent="class"
          variant="ribbon"
          rightSlot={
            <div className="no-print flex flex-wrap items-center gap-2">
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'action', label: 'Action' },
                    { id: 'bonus_action', label: 'Bonus Action' },
                    { id: 'reaction', label: 'Reaction' },
                    { id: 'passive', label: 'Passive' },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActionFilter(f.id)}
                    className={`rounded px-2.5 py-1 text-[13px] font-bold ${
                      actionFilter === f.id
                        ? 'border border-ornament bg-banner text-banner-ink'
                        : 'bg-elevated text-ink-secondary hover:text-ink'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setFeatModalOpen(true)}
                className="wow-btn-secondary rounded border border-border-strong bg-elevated px-2.5 py-1 text-[13px] font-bold text-ink hover:bg-inset"
              >
                + Feat
              </button>
              <button
                type="button"
                onClick={() => setOptModalOpen(true)}
                className="wow-btn-secondary rounded border border-border-strong bg-elevated px-2.5 py-1 text-[13px] font-bold text-ink hover:bg-inset"
              >
                + Class Opt
              </button>
              <button
                type="button"
                onClick={() => setCustomFeatModalOpen(true)}
                className="wow-btn-primary inline-flex items-center gap-1 rounded bg-accent px-3 py-1 text-[13px] font-bold text-on-accent"
              >
                <Plus className="h-3.5 w-3.5" /> Custom Feature / Blessing
              </button>
            </div>
          }
        />

        <div className="sheet-powers-features-grid max-h-80 overflow-y-auto pr-1">
          {filteredPowers.map((item) => (
            <div key={item.key} className="rounded-md border border-border-subtle bg-canvas p-3 text-sm">
              <RuleTrigger
                entry={item.entry}
                actions={
                  item.removable
                    ? [{ label: 'Remove from Hero', variant: 'danger', onClick: item.removable }]
                    : undefined
                }
                className="block"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-bold italic text-accent hover:underline">{item.title}</span>{' '}
                    <span className="text-[13px] font-medium text-ink-muted">— {item.source}</span>
                  </div>
                  <div className="no-print flex shrink-0 items-center gap-1.5">
                    {item.activeToggle && (
                      <button
                        type="button"
                        onClick={item.activeToggle.onToggle}
                        className={`rounded px-2 py-0.5 text-xs font-bold ${
                          item.activeToggle.active
                            ? 'bg-accent text-on-accent'
                            : 'border border-border-subtle bg-surface text-ink-muted'
                        }`}
                      >
                        {item.activeToggle.active ? 'On' : 'Off'}
                      </button>
                    )}
                    {item.removable && (
                      <button
                        type="button"
                        onClick={item.removable}
                        className="text-danger hover:opacity-80"
                        title="Remove"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="mt-1 leading-snug text-ink-secondary">{item.description}</p>
              </RuleTrigger>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 2: SPELLCASTING & GRIMOIRE (Cleanly collapsed for pure non-casters until expanded) */}
      {!showFullSpellBlock ? (
        <div className="sheet-card flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3">
          <span className="text-sm text-ink-muted">
            Non-spellcasting martial class — spell slot rows collapsed so Abilities &amp; Talents take focus.
          </span>
          <div className="no-print flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowCasterIfNonCaster(true);
                setSpellModalOpen(true);
              }}
              className="wow-btn-secondary rounded border border-border-strong bg-elevated px-3 py-1.5 text-[13px] font-bold text-ink"
            >
              + Add Spell
            </button>
            <button
              type="button"
              onClick={() => {
                setShowCasterIfNonCaster(true);
                setCustomSpellModalOpen(true);
              }}
              className="wow-btn-primary rounded bg-accent px-3 py-1.5 text-[13px] font-bold text-on-accent"
            >
              + Custom Spell
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Concentration Tracker + Slots + Add Spell Buttons */}
          <div className="sheet-card flex flex-wrap items-center justify-between gap-2.5 rounded-xl p-3.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="flex items-center gap-1.5 rounded border border-border-strong bg-elevated px-3 py-1.5 text-sm">
                <Flame className="h-4 w-4 text-warning" />
                <span className="font-bold text-ink">Concentration:</span>
                <input
                  type="text"
                  value={character.concentratingSpellName ?? ''}
                  onChange={(e) => onUpdate((prev) => ({ ...prev, concentratingSpellName: e.target.value || undefined }))}
                  placeholder="None"
                  className="wow-input w-36 rounded bg-transparent px-1.5 py-0.5 text-sm font-semibold text-ink focus:outline-none"
                />
              </div>

              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => {
                const max = sc.spellSlotsMax[lvl] ?? 0;
                if (max === 0) return null;
                const used = Math.min(max, character.spellSlotsUsed[lvl] ?? 0);
                const remaining = Math.max(0, max - used);
                return (
                  <div key={lvl} className="rounded border border-border-subtle bg-canvas px-2.5 py-1.5">
                    <div className="text-xs font-bold uppercase text-ink-muted">
                      Lv.{lvl} ({remaining}/{max})
                    </div>
                    <div className="mt-1 flex gap-1.5">
                      {Array.from({ length: max }).map((_, idx) => {
                        const available = idx < remaining;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => {
                                const curUsed = prev.spellSlotsUsed[lvl] ?? 0;
                                const nextUsed = available ? Math.min(max, curUsed + 1) : Math.max(0, curUsed - 1);
                                return {
                                  ...prev,
                                  spellSlotsUsed: { ...prev.spellSlotsUsed, [lvl]: nextUsed },
                                };
                              })
                            }
                            className={`wow-pip h-4 w-4 rounded-sm border border-border-strong ${
                              available ? 'bg-resource' : 'bg-surface'
                            }`}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {sc.pactSlotsMax > 0 && (
                <div className="rounded border border-border-strong bg-elevated px-3 py-1.5">
                  <div className="text-xs font-bold uppercase text-ink">
                    Pact Lv.{sc.pactSlotLevel} ({Math.max(0, sc.pactSlotsMax - character.pactSlotsUsed)}/{sc.pactSlotsMax})
                  </div>
                  <div className="mt-1 flex gap-1.5">
                    {Array.from({ length: sc.pactSlotsMax }).map((_, idx) => {
                      const available = idx < sc.pactSlotsMax - character.pactSlotsUsed;
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              pactSlotsUsed: available
                                ? Math.min(sc.pactSlotsMax, prev.pactSlotsUsed + 1)
                                : Math.max(0, prev.pactSlotsUsed - 1),
                            }))
                          }
                          className={`wow-pip h-4 w-4 rounded-full border border-border-strong ${
                            available ? 'bg-resource' : 'bg-surface'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="no-print flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSpellModalOpen(true)}
                className="wow-btn-secondary inline-flex items-center gap-1 rounded border border-border-strong bg-elevated px-3 py-1.5 text-[13px] font-bold text-ink hover:bg-inset"
              >
                <Plus className="h-3.5 w-3.5" /> Compendium Spell
              </button>
              <button
                type="button"
                onClick={() => setCustomSpellModalOpen(true)}
                className="wow-btn-primary inline-flex items-center gap-1 rounded bg-accent px-3 py-1.5 text-[13px] font-bold text-on-accent hover:opacity-90"
              >
                <Sparkles className="h-3.5 w-3.5" /> + Custom Spell
              </button>
            </div>
          </div>

          {/* Granted by Equipped Gear & Artifacts */}
          {derived.grantedSpells.length > 0 && (
            <div className="sheet-card space-y-2.5 rounded-xl p-4">
              <GrimoireSectionHeader
                title={`GRANTED BY EQUIPPED GEAR & ARTIFACTS (${derived.grantedSpells.length})`}
                icon="spark"
                align="split"
                variant="ribbon"
              />
              <div className="sheet-powers-features-grid">
                {derived.grantedSpells.map((gs) => (
                  <div key={`${gs.sourceItemId}-${gs.entry.id}`} className="flex items-start justify-between gap-2 rounded border border-border-subtle bg-canvas p-2.5 text-sm">
                    <div className="flex min-w-0 items-start gap-2">
                      <WowIconSlot size="sm" rarity={gs.sourceRarity} className="mt-0.5">
                        <GrimoireIcon kind="spark" className={`h-4 w-4 ${rarityTextClass(gs.sourceRarity)}`} />
                      </WowIconSlot>
                      <div className="min-w-0">
                        <div className="font-bold text-ink">
                          {gs.spellName}{' '}
                          <span className={`text-[13px] ${rarityTextClass(gs.sourceRarity)}`}>
                            ({gs.sourceItemName})
                          </span>
                        </div>
                        <div className="text-xs text-ink-muted">
                          {gs.spellLevel === 0 ? 'Cantrip' : `Lv.${gs.spellLevel}`} · {gs.castingTime} · {gs.range}
                          {gs.entry.chargeCost ? ` · ${gs.entry.chargeCost} charge(s)` : ''}
                          {typeof gs.entry.usesRemaining === 'number'
                            ? ` · ${gs.entry.usesRemaining}/${gs.entry.usesMax} uses${gs.entry.recharge ? ` (${gs.entry.recharge})` : ''}`
                            : ''}
                        </div>
                        {(typeof gs.fixedAttackBonus === 'number' || typeof gs.fixedSaveDc === 'number') && (
                          <div className="mt-1 flex flex-wrap gap-1.5">
                            {typeof gs.fixedAttackBonus === 'number' && (
                              <span className="rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-1.5 py-0.5 text-[11px] font-bold text-rarity-heirloom">
                                Fixed Attack: {formatSigned(gs.fixedAttackBonus)}
                              </span>
                            )}
                            {typeof gs.fixedSaveDc === 'number' && (
                              <span className="rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-1.5 py-0.5 text-[11px] font-bold text-rarity-heirloom">
                                Fixed Save DC: {gs.fixedSaveDc}
                              </span>
                            )}
                          </div>
                        )}
                        {gs.description && <p className="mt-0.5 text-[13px] text-ink-secondary">{gs.description}</p>}
                      </div>
                    </div>
                    <div className="no-print flex shrink-0 items-center gap-1.5">
                      {(typeof gs.fixedAttackBonus === 'number' || (gs.attackRoll && typeof sc.spellAttackBonus === 'number')) && (
                        <button
                          type="button"
                          onClick={() => {
                            const atkBonus = gs.fixedAttackBonus ?? sc.spellAttackBonus!;
                            const r = rollD20WithState(atkBonus, 'normal');
                            onRoll(`${gs.spellName} Attack`, r.detail, r.total, r.advState, r.natFlag);
                          }}
                          className="rounded border border-border-strong bg-surface px-2 py-0.5 text-xs font-bold text-ink"
                        >
                          {formatSigned(gs.fixedAttackBonus ?? sc.spellAttackBonus!)}
                        </button>
                      )}
                      {gs.damageFormula && (
                        <button
                          type="button"
                          onClick={() => {
                            const dmg = rollDamageString(gs.damageFormula!);
                            onRoll(`${gs.spellName} Roll`, `${dmg.detail} (${gs.damageType ?? 'Magic'})`, dmg.total);
                          }}
                          className="rounded border border-border-subtle bg-surface px-2 py-0.5 text-xs font-bold text-accent"
                        >
                          <Dices className="inline h-3.5 w-3.5" /> {gs.damageFormula}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleCastGrantedSpell(gs)}
                        className="rounded bg-accent px-2.5 py-0.5 text-xs font-bold text-on-accent"
                      >
                        Cast
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3-Column Spellbook Grid (Levels 0..9, merging standard + customSpells) */}
          <div className="sheet-powers-spells-grid">
            {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => {
              const stdAtLvl = knownSpells.filter((s) => s.level === lvl);
              const custAtLvl = customSpells.filter((s) => s.level === lvl);
              const totalAtLvl = stdAtLvl.length + custAtLvl.length;

              return (
                <div key={lvl} className="sheet-card rounded-xl p-3.5">
                  <GrimoireSectionHeader
                    title={lvl === 0 ? 'CANTRIPS (LEVEL 0)' : `SPELL LEVEL ${lvl}`}
                    icon="grimoire"
                    align="split"
                    className="mb-2"
                    rightSlot={<span className="text-xs font-bold text-ink-muted">{totalAtLvl}</span>}
                  />

                  {totalAtLvl === 0 ? (
                    <p className="text-sm italic text-ink-muted">No spells recorded.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {stdAtLvl.map((sp) => {
                        const prepared = character.preparedSpellIds.includes(sp.id);
                        const expanded = expandedId === sp.id;
                        return (
                          <div key={sp.id} className="rounded border border-border-subtle bg-canvas px-2.5 py-2 text-sm">
                            <div className="flex items-center justify-between gap-1.5">
                              <div className="flex min-w-0 items-center gap-1.5">
                                <WowIconSlot size="sm">
                                  <GrimoireIcon kind="grimoire" className="h-3.5 w-3.5 text-class-ink" />
                                </WowIconSlot>
                                {lvl > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      onUpdate((prev) => ({
                                        ...prev,
                                        preparedSpellIds: prepared
                                          ? prev.preparedSpellIds.filter((id) => id !== sp.id)
                                          : [...prev.preparedSpellIds, sp.id],
                                      }))
                                    }
                                    className={`h-3.5 w-3.5 shrink-0 rounded-full border border-border-strong ${
                                      prepared ? 'bg-accent' : 'bg-surface'
                                    }`}
                                  />
                                )}
                                <RuleTrigger
                                  entry={lookupRuleEntry('spell', sp.id)}
                                  actions={[
                                    {
                                      label: lvl > 0 ? `Cast (Level ${lvl})` : 'Cast Cantrip',
                                      variant: 'primary',
                                      onClick: () => handleCastStandardOrCustom(lvl, sp.concentration, sp.name),
                                    },
                                    {
                                      label: 'Remove from Grimoire',
                                      variant: 'danger',
                                      onClick: () => handleToggleSpell(sp),
                                    },
                                  ]}
                                  className="min-w-0"
                                >
                                  <span className="block truncate text-left font-bold text-ink hover:text-accent">
                                    {sp.name}
                                  </span>
                                </RuleTrigger>
                                {sp.concentration && <span className="text-xs font-bold text-accent">C</span>}
                                {sp.ritual && <span className="text-xs font-bold text-accent-secondary">R</span>}
                              </div>

                              <div className="no-print flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCastStandardOrCustom(lvl, sp.concentration, sp.name)}
                                  className="inline-flex items-center gap-0.5 rounded border border-border-strong bg-elevated px-2 py-0.5 text-xs font-bold text-ink hover:bg-inset"
                                >
                                  <Sparkles className="h-3 w-3 text-accent" /> Cast
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setExpandedId(expanded ? null : sp.id)}
                                  className="text-ink-muted hover:text-ink"
                                >
                                  <BookOpen className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleSpell(sp)}
                                  className="text-danger hover:opacity-80"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            {expanded && (
                              <div className="mt-2 space-y-1 border-t border-border-subtle pt-1.5 text-[13px] text-ink-secondary">
                                <div>
                                  <strong>{sp.school}</strong> · {sp.castingTime} · {sp.range} · {sp.components} · {sp.duration}
                                </div>
                                <p>{sp.description}</p>
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {custAtLvl.map((csp) => (
                        <div key={csp.id} className="rounded border border-border-strong bg-accent-soft/40 px-2.5 py-2 text-sm">
                          <div className="flex items-center justify-between gap-1.5">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <WowIconSlot size="sm">
                                <GrimoireIcon kind="spark" className="h-3.5 w-3.5 text-class-ink" />
                              </WowIconSlot>
                              <div className="min-w-0">
                                <span className="font-bold text-accent">{csp.name}</span>{' '}
                                <span className="text-xs font-bold uppercase text-ink-muted">[Custom]</span>
                              </div>
                            </div>
                            <div className="no-print flex shrink-0 items-center gap-1">
                              {csp.attackRoll && typeof sc.spellAttackBonus === 'number' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const r = rollD20WithState(sc.spellAttackBonus!, 'normal');
                                    onRoll(`${csp.name} Attack`, r.detail, r.total, r.advState, r.natFlag);
                                  }}
                                  className="rounded border border-border-strong bg-surface px-1.5 py-0.5 text-xs font-bold text-ink"
                                >
                                  {formatSigned(sc.spellAttackBonus)}
                                </button>
                              )}
                              {csp.damageFormula && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const d = rollDamageString(csp.damageFormula!);
                                    onRoll(`${csp.name} Damage`, `${d.detail} (${csp.damageType ?? 'Magic'})`, d.total);
                                  }}
                                  className="rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-xs font-bold text-accent"
                                >
                                  {csp.damageFormula}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleCastStandardOrCustom(lvl, csp.concentration, csp.name)}
                                className="rounded bg-accent px-2 py-0.5 text-xs font-bold text-on-accent"
                              >
                                Cast
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdate((prev) => ({
                                    ...prev,
                                    customSpells: (prev.customSpells ?? []).filter((x) => x.id !== csp.id),
                                  }))
                                }
                                className="text-danger"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                          <p className="mt-1 text-[13px] text-ink-secondary">{csp.description}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </SheetPaperFrame>
  );
}
