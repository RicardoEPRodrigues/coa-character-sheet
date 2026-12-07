import { useEffect, useMemo, useState } from 'react';
import { ArrowUpCircle, ChevronLeft, ChevronRight, Dices, X } from 'lucide-react';
import {
  ABILITIES,
  ABILITY_LABELS,
  type AbilityKey,
  type LevelUpChoice,
} from '../../types/index.js';
import {
  applyLevelUpChoiceToState,
  CLASSES_DATA,
  computeCharacterStats,
  getClassById,
  getFeatById,
  previewLevelUp,
  SPELLS_DATA,
  TALENTS_DATA,
} from '../../engine/index.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { getClassCrestRelPath, getSpecIconRelPath } from '../../themes/assetResolver.js';
import { useInspectorStore } from '../../store/useInspectorStore.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { formatSigned, rollDie } from '../shared/sheetUtils.js';

const WIZARD_STEPS = [
  '1. Class & Hit Points',
  '2. Features & Scaling',
  '3. Milestone Choices',
  '4. Summary Diff',
] as const;

export function LevelUpWizard() {
  const open = useInspectorStore((s) => s.levelUpOpen);
  const closeLevelUp = useInspectorStore((s) => s.closeLevelUp);

  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const commitActiveLevelUp = useProfileStore((s) => s.commitActiveLevelUp);
  const recordRoll = useProfileStore((s) => s.recordRoll);

  const [step, setStep] = useState(0);
  const [classId, setClassId] = useState('warrior');
  const [hpMethod, setHpMethod] = useState<'average' | 'roll'>('average');
  const [rolledHp, setRolledHp] = useState<number>(6);
  const [specializationId, setSpecializationId] = useState<string>('');
  const [milestoneMode, setMilestoneMode] = useState<'asi' | 'feat'>('asi');
  const [asiMode, setAsiMode] = useState<'plus2' | 'split'>('plus2');
  const [asiPrimary, setAsiPrimary] = useState<AbilityKey>('str');
  const [asiSecondary, setAsiSecondary] = useState<AbilityKey>('con');
  const [featId, setFeatId] = useState<string>('');
  const [featAsiAb, setFeatAsiAb] = useState<AbilityKey>('str');
  const [featQuery, setFeatQuery] = useState('');
  const [newSpellIds, setNewSpellIds] = useState<string[]>([]);
  const [spellQuery, setSpellQuery] = useState('');
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string[]>>({});

  useEffect(() => {
    if (!open || !activeCharacter) return;
    const primary = activeCharacter.classes[0];
    const cid = primary?.classId ?? 'warrior';
    const cls = getClassById(cid);
    const avg = cls ? cls.hitDie / 2 + 1 : 6;
    setStep(0);
    setClassId(cid);
    setHpMethod('average');
    setRolledHp(avg);
    setSpecializationId(
      primary?.specializationId ??
        cls?.specializations.find((s) => activeCharacter.extendedContentEnabled || !s.extendedOnly)?.id ??
        ''
    );
    setMilestoneMode('asi');
    setAsiMode('plus2');
    setAsiPrimary(cls?.primaryAbilities[0] ?? 'str');
    setAsiSecondary(cls?.primaryAbilities[1] ?? 'con');
    setFeatId('');
    setFeatQuery('');
    setNewSpellIds([]);
    setSpellQuery('');
    setSelectedOptions({});
  }, [open, activeCharacter?.id]);

  const clsDef = useMemo(() => getClassById(classId) ?? CLASSES_DATA[0], [classId]);

  const asiPayload = useMemo<Partial<Record<AbilityKey, number>> | undefined>(() => {
    if (milestoneMode !== 'asi') return undefined;
    if (asiMode === 'plus2') return { [asiPrimary]: 2 };
    if (asiPrimary === asiSecondary) return { [asiPrimary]: 2 };
    return { [asiPrimary]: 1, [asiSecondary]: 1 };
  }, [milestoneMode, asiMode, asiPrimary, asiSecondary]);

  const baseChoice: LevelUpChoice = useMemo(
    () => ({
      classId,
      hpMethod,
      ...(hpMethod === 'roll' ? { rolledHp } : {}),
      ...(specializationId ? { specializationId } : {}),
    }),
    [classId, hpMethod, rolledHp, specializationId]
  );

  const previewBase = useMemo(() => {
    if (!activeCharacter) return null;
    try {
      return previewLevelUp(activeCharacter, baseChoice);
    } catch {
      return null;
    }
  }, [activeCharacter, baseChoice]);

  const fullChoice: LevelUpChoice = useMemo(() => {
    const grantsAsi = previewBase?.grantsAsiOrFeat ?? false;
    const pickedFeat = grantsAsi && milestoneMode === 'feat' ? getFeatById(featId) : undefined;
    return {
      ...baseChoice,
      ...(grantsAsi && milestoneMode === 'asi' && asiPayload ? { asi: asiPayload } : {}),
      ...(pickedFeat
        ? {
            featId: pickedFeat.id,
            ...(pickedFeat.asiOptions
              ? { featAsi: { [featAsiAb]: pickedFeat.asiOptions.amount } }
              : {}),
          }
        : {}),
      ...(newSpellIds.length > 0 ? { newSpellIds } : {}),
      ...(Object.keys(selectedOptions).length > 0 ? { selectedOptions } : {}),
    };
  }, [baseChoice, previewBase, milestoneMode, asiPayload, featId, featAsiAb, newSpellIds, selectedOptions]);

  const diffAndStats = useMemo(() => {
    if (!activeCharacter) return null;
    try {
      const before = computeCharacterStats(activeCharacter);
      const diff = previewLevelUp(activeCharacter, fullChoice);
      const { nextState } = applyLevelUpChoiceToState(activeCharacter, fullChoice);
      const after = computeCharacterStats(nextState);
      return { before, diff, after };
    } catch {
      return null;
    }
  }, [activeCharacter, fullChoice]);

  if (!open || !activeCharacter || !diffAndStats) return null;

  const { before, diff, after } = diffAndStats;
  const classEntry = activeCharacter.classes.find((c) => c.classId === classId);
  const currentClassLvl = classEntry?.level ?? 0;
  const targetClassLvl = currentClassLvl + 1;

  const visibleClasses = CLASSES_DATA.filter(
    (c) => activeCharacter.extendedContentEnabled || !c.extendedOnly
  );
  const visibleSpecs = clsDef.specializations.filter(
    (s) => activeCharacter.extendedContentEnabled || !s.extendedOnly
  );
  const activeSpecObj = clsDef.specializations.find(
    (s) => s.id === (classEntry?.specializationId ?? specializationId)
  );

  // Max castable spell level after leveling
  const maxCastableLvl = Math.max(
    after.spellcasting.pactSlotLevel || 0,
    ...Object.entries(after.spellcasting.spellSlotsMax)
      .filter(([, count]) => count > 0)
      .map(([lvl]) => Number(lvl)),
    0
  );

  const availableSpells = SPELLS_DATA.filter((sp) => {
    if (!activeCharacter.extendedContentEnabled && sp.extendedOnly) return false;
    if (activeCharacter.knownSpellIds.includes(sp.id)) return false;
    if (sp.level > Math.max(1, maxCastableLvl)) return false;
    const matchesClass =
      sp.classes.includes(clsDef.id) || (clsDef.id === 'evoker' && sp.classes.includes('mage'));
    if (!matchesClass) return false;
    if (spellQuery.trim()) {
      return sp.name.toLowerCase().includes(spellQuery.trim().toLowerCase());
    }
    return true;
  });

  const availableFeats = TALENTS_DATA.filter((f) => {
    if (f.category === 'profession') return false;
    if (!activeCharacter.extendedContentEnabled && f.extendedOnly) return false;
    if (activeCharacter.featIds.includes(f.id)) return false;
    if (featQuery.trim()) {
      const q = featQuery.trim().toLowerCase();
      return (
        f.name.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const resolveFeatureDescription = (name: string): string => {
    const clean = name.includes(': ') ? name.split(': ').slice(1).join(': ') : name;
    const clsFeat = clsDef.features.find(
      (f) => f.name.toLowerCase() === clean.toLowerCase() && f.level === targetClassLvl
    ) ?? clsDef.features.find((f) => f.name.toLowerCase() === clean.toLowerCase());
    if (clsFeat) return clsFeat.description;
    const specFeat = activeSpecObj?.features.find((f) => f.name.toLowerCase() === clean.toLowerCase());
    if (specFeat) return specFeat.description;
    return 'Unlocked progression feature.';
  };

  const handleConfirm = async () => {
    await commitActiveLevelUp(fullChoice);
    closeLevelUp();
  };

  return (
    <div className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="sheet-paper modal-faction-frame flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl">
        {/* Top Modal Header */}
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-5 py-3 text-chrome-ink">
          <div className="flex items-center gap-2.5">
            <CrestImage
              relPath={getClassCrestRelPath(clsDef.id)}
              fallbackKey={clsDef.id === 'evoker' ? 'evoker' : 'default'}
              alt={clsDef.name}
              className="h-7 w-7 object-contain"
            />
            <div>
              <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
                Guided Level-Up · {activeCharacter.name} (Lv.{before.totalLevel} → Lv.{diff.newLevel})
              </h3>
              <p className="text-[11px] text-chrome-muted">
                Powered by 5e progression tables, subclasses, ASIs, talents &amp; resource scaling
              </p>
            </div>
          </div>
          <button type="button" onClick={closeLevelUp} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Stepper */}
        <div className="flex flex-wrap gap-1 border-b border-border-subtle bg-elevated px-5 py-2">
          {WIZARD_STEPS.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`rounded px-2.5 py-1 text-xs font-bold transition ${
                step === idx ? 'bg-accent text-on-accent' : 'bg-surface text-ink-secondary hover:text-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {/* STEP 1: Class & HP */}
          {step === 0 && (
            <div className="space-y-4">
              <div className="sheet-card rounded-lg p-3.5 space-y-2">
                <label className="block text-[11px] font-bold uppercase text-ink-muted">
                  Select Class to Advance (Primary or Multiclass)
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  <select
                    value={classId}
                    onChange={(e) => {
                      const nextCls = getClassById(e.target.value);
                      setClassId(e.target.value);
                      if (nextCls) setRolledHp(nextCls.hitDie / 2 + 1);
                      const existing = activeCharacter.classes.find((c) => c.classId === e.target.value);
                      setSpecializationId(
                        existing?.specializationId ?? nextCls?.specializations[0]?.id ?? ''
                      );
                    }}
                    className="rounded border border-border-strong bg-canvas px-3 py-1.5 text-sm font-bold text-ink"
                  >
                    {visibleClasses.map((c) => {
                      const cur = activeCharacter.classes.find((x) => x.classId === c.id)?.level ?? 0;
                      return (
                        <option key={c.id} value={c.id} disabled={cur >= 20}>
                          {c.name} ({cur > 0 ? `Lv.${cur} → Lv.${cur + 1}` : 'Multiclass Lv.1'})
                        </option>
                      );
                    })}
                  </select>
                  <span className="rounded bg-accent-soft px-2.5 py-1 text-xs font-bold text-accent">
                    Hit Die: d{clsDef.hitDie} · {clsDef.name} Lv.{targetClassLvl}
                  </span>
                </div>
                {currentClassLvl === 0 && (
                  <p className="text-[11px] text-ink-secondary">
                    Multiclass Prerequisite:{' '}
                    {clsDef.multiclassRequirement.abilities
                      .map((a) => `${a.ability.toUpperCase()} ${a.min}`)
                      .join(clsDef.multiclassRequirement.mode === 'and' ? ' and ' : ' or ')}
                    . Proficiencies gained: {clsDef.multiclassRequirement.proficienciesGained.join(', ') || 'None'}.
                  </p>
                )}
              </div>

              <div className="sheet-card rounded-lg p-3.5 space-y-3">
                <div className="font-sheet-serif text-sm font-bold uppercase text-ink">
                  Hit Point Increase (CON {formatSigned(after.modifiers.con)})
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setHpMethod('average')}
                    className={`rounded-lg border p-3 text-left transition ${
                      hpMethod === 'average'
                        ? 'border-border-strong bg-accent-soft ring-1 ring-accent'
                        : 'border-border-subtle bg-canvas hover:border-border-strong'
                    }`}
                  >
                    <div className="font-bold text-ink">Fixed Average ({clsDef.hitDie / 2 + 1})</div>
                    <div className="mt-0.5 text-[11px] text-ink-secondary">
                      Predictable 5e average: +{clsDef.hitDie / 2 + 1} base + CON mod
                    </div>
                  </button>

                  <div
                    onClick={() => setHpMethod('roll')}
                    className={`cursor-pointer rounded-lg border p-3 text-left transition ${
                      hpMethod === 'roll'
                        ? 'border-border-strong bg-accent-soft ring-1 ring-accent'
                        : 'border-border-subtle bg-canvas hover:border-border-strong'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-ink">Roll d{clsDef.hitDie}</span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const r = rollDie(clsDef.hitDie);
                          setHpMethod('roll');
                          setRolledHp(r);
                          recordRoll(
                            `Level-Up Hit Die (d${clsDef.hitDie})`,
                            `Rolled [${r}] + ${after.modifiers.con} CON`,
                            Math.max(1, r + after.modifiers.con)
                          );
                        }}
                        className="inline-flex items-center gap-1 rounded bg-accent px-2.5 py-1 text-[11px] font-bold text-on-accent"
                      >
                        <Dices className="h-3.5 w-3.5" /> Roll d{clsDef.hitDie}
                      </button>
                    </div>
                    <div className="mt-2 flex items-center gap-2">
                      <span className="text-[11px] text-ink-secondary">Die Result:</span>
                      <input
                        type="number"
                        min={1}
                        max={clsDef.hitDie}
                        value={rolledHp}
                        onChange={(e) => {
                          setHpMethod('roll');
                          setRolledHp(Math.max(1, Math.min(clsDef.hitDie, Number(e.target.value) || 1)));
                        }}
                        className="w-14 rounded border border-border-strong bg-surface px-1.5 py-0.5 text-center font-bold text-ink"
                      />
                    </div>
                  </div>
                </div>

                <div className="rounded border border-border-subtle bg-canvas px-3 py-2 text-xs">
                  <strong>Preview HP Change:</strong> {before.maxHp} → <strong className="text-success">{diff.newMaxHp}</strong> ({diff.hpDelta >= 0 ? `+${diff.hpDelta}` : diff.hpDelta} Max HP)
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Unlocked Features & Resource Scaling */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="sheet-card rounded-lg p-3.5 space-y-2">
                <div className="font-sheet-serif text-sm font-bold uppercase text-ink">
                  Unlocked Features at {clsDef.name} Level {targetClassLvl}
                </div>
                {diff.unlockedFeatures.length === 0 ? (
                  <p className="text-ink-muted">Standard spell/slot/HP progression at this level.</p>
                ) : (
                  <div className="space-y-2">
                    {diff.unlockedFeatures.map((featName) => (
                      <div key={featName} className="rounded border border-border-subtle bg-canvas p-2.5">
                        <div className="font-bold text-accent">{featName}</div>
                        <p className="mt-0.5 text-[11px] leading-snug text-ink-secondary">
                          {resolveFeatureDescription(featName)}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="sheet-card rounded-lg p-3.5 space-y-2">
                <div className="font-sheet-serif text-sm font-bold uppercase text-ink">
                  Automatic Resource &amp; Slot Scaling
                </div>
                {diff.resourceChanges.length === 0 && diff.newProficiencyBonus === diff.previousProficiencyBonus ? (
                  <p className="text-ink-muted">No resource cap or Proficiency Bonus changes at this level.</p>
                ) : (
                  <div className="space-y-1.5">
                    {diff.newProficiencyBonus !== diff.previousProficiencyBonus && (
                      <div className="flex items-center justify-between rounded border border-border-strong bg-accent-soft px-3 py-1.5 font-bold text-ink">
                        <span>Proficiency Bonus</span>
                        <span>+{diff.previousProficiencyBonus} → +{diff.newProficiencyBonus}</span>
                      </div>
                    )}
                    {diff.resourceChanges.map((rc) => (
                      <div key={rc.name} className="flex items-center justify-between rounded border border-border-subtle bg-canvas px-3 py-1.5">
                        <span className="font-semibold text-ink">{rc.name}</span>
                        <span className="font-bold text-accent">{rc.before} → {rc.after}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* STEP 3: Milestone Choices */}
          {step === 2 && (
            <div className="space-y-4">
              {diff.requiresSpecializationChoice && (
                <div className="sheet-card rounded-lg p-3.5 space-y-2">
                  <div className="font-sheet-serif text-sm font-bold uppercase text-ink">
                    Choose Specialization ({clsDef.name} Lv.{clsDef.subclassLevel})
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    {visibleSpecs.map((sp) => {
                      const active = specializationId === sp.id;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => setSpecializationId(sp.id)}
                          className={`flex items-center gap-2 rounded border p-2.5 text-left transition ${
                            active
                              ? 'border-border-strong bg-accent-soft ring-1 ring-accent'
                              : 'border-border-subtle bg-canvas hover:border-border-strong'
                          }`}
                        >
                          <CrestImage
                            relPath={getSpecIconRelPath(sp.id, clsDef.id)}
                            fallbackKey={clsDef.id === 'evoker' ? 'evoker' : 'default'}
                            alt={sp.name}
                            className="h-7 w-7 shrink-0 rounded object-contain"
                          />
                          <div>
                            <div className="font-bold text-ink">{sp.name}</div>
                            {sp.shortSummary && (
                              <div className="line-clamp-2 text-[10px] text-ink-muted">{sp.shortSummary}</div>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {diff.grantsAsiOrFeat && (
                <div className="sheet-card rounded-lg p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sheet-serif text-sm font-bold uppercase text-ink">
                      Ability Score Improvement or Feat
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setMilestoneMode('asi')}
                        className={`rounded px-3 py-1 text-xs font-bold ${
                          milestoneMode === 'asi' ? 'bg-accent text-on-accent' : 'bg-inset text-ink'
                        }`}
                      >
                        Ability Score (+2 / +1,+1)
                      </button>
                      <button
                        type="button"
                        onClick={() => setMilestoneMode('feat')}
                        className={`rounded px-3 py-1 text-xs font-bold ${
                          milestoneMode === 'feat' ? 'bg-accent text-on-accent' : 'bg-inset text-ink'
                        }`}
                      >
                        Choose Feat / Talent
                      </button>
                    </div>
                  </div>

                  {milestoneMode === 'asi' ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setAsiMode('plus2')}
                          className={`rounded border px-2.5 py-1 font-bold ${
                            asiMode === 'plus2' ? 'border-border-strong bg-accent text-on-accent' : 'border-border-subtle bg-canvas text-ink'
                          }`}
                        >
                          +2 Single Ability
                        </button>
                        <button
                          type="button"
                          onClick={() => setAsiMode('split')}
                          className={`rounded border px-2.5 py-1 font-bold ${
                            asiMode === 'split' ? 'border-border-strong bg-accent text-on-accent' : 'border-border-subtle bg-canvas text-ink'
                          }`}
                        >
                          +1 / +1 Two Abilities
                        </button>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <select
                          value={asiPrimary}
                          onChange={(e) => setAsiPrimary(e.target.value as AbilityKey)}
                          className="rounded border border-border-strong bg-canvas px-2.5 py-1 font-bold text-ink"
                        >
                          {ABILITIES.map((ab) => (
                            <option key={ab} value={ab}>
                              {ABILITY_LABELS[ab]} (Current {before.abilities[ab]})
                            </option>
                          ))}
                        </select>
                        {asiMode === 'split' && (
                          <select
                            value={asiSecondary}
                            onChange={(e) => setAsiSecondary(e.target.value as AbilityKey)}
                            className="rounded border border-border-strong bg-canvas px-2.5 py-1 font-bold text-ink"
                          >
                            {ABILITIES.filter((a) => a !== asiPrimary).map((ab) => (
                              <option key={ab} value={ab}>
                                {ABILITY_LABELS[ab]} (Current {before.abilities[ab]})
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <input
                        type="text"
                        value={featQuery}
                        onChange={(e) => setFeatQuery(e.target.value)}
                        placeholder="Search feats / talents..."
                        className="w-full rounded border border-border-strong bg-canvas px-2.5 py-1 text-xs text-ink"
                      />
                      <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                        {availableFeats.slice(0, 40).map((f) => {
                          const picked = featId === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              onClick={() => {
                                setFeatId(f.id);
                                if (f.asiOptions?.from?.[0]) setFeatAsiAb(f.asiOptions.from[0]);
                              }}
                              className={`block w-full rounded border px-2.5 py-1.5 text-left ${
                                picked
                                  ? 'border-border-strong bg-accent-soft ring-1 ring-accent'
                                  : 'border-border-subtle bg-canvas hover:border-border-strong'
                              }`}
                            >
                              <div className="font-bold text-ink">{f.name}</div>
                              <div className="line-clamp-2 text-[10px] text-ink-secondary">{f.description}</div>
                            </button>
                          );
                        })}
                      </div>
                      {featId && getFeatById(featId)?.asiOptions && (
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink">Feat ASI Bonus:</span>
                          <select
                            value={featAsiAb}
                            onChange={(e) => setFeatAsiAb(e.target.value as AbilityKey)}
                            className="rounded border border-border-strong bg-canvas px-2 py-1 font-bold text-ink"
                          >
                            {(getFeatById(featId)!.asiOptions!.from ?? [...ABILITIES]).map((ab) => (
                              <option key={ab} value={ab}>
                                +{getFeatById(featId)!.asiOptions!.amount} {ab.toUpperCase()}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {clsDef.extraLists && clsDef.extraLists.length > 0 && (
                <div className="sheet-card rounded-lg p-3.5 space-y-2">
                  <div className="font-sheet-serif text-sm font-bold uppercase text-ink">
                    Optional New Class Talents / Options
                  </div>
                  {clsDef.extraLists.map((list) => {
                    const already = new Set(classEntry?.selectedOptions?.[list.id] ?? []);
                    const newlyPicked = selectedOptions[list.id] ?? [];
                    return (
                      <div key={list.id} className="space-y-1">
                        <div className="text-[11px] font-bold text-ink-muted">{list.name}</div>
                        <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                          {list.items
                            .filter((i) => !already.has(i.id))
                            .slice(0, 24)
                            .map((item) => {
                              const picked = newlyPicked.includes(item.id);
                              return (
                                <button
                                  key={item.id}
                                  type="button"
                                  onClick={() =>
                                    setSelectedOptions((prev) => ({
                                      ...prev,
                                      [list.id]: picked
                                        ? (prev[list.id] ?? []).filter((x) => x !== item.id)
                                        : [...(prev[list.id] ?? []), item.id],
                                    }))
                                  }
                                  className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                                    picked ? 'border-border-strong bg-accent text-on-accent' : 'border-border-subtle bg-canvas text-ink'
                                  }`}
                                >
                                  {item.name}
                                </button>
                              );
                            })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {after.spellcasting.hasSpellcasting && availableSpells.length > 0 && (
                <div className="sheet-card rounded-lg p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-sheet-serif text-sm font-bold uppercase text-ink">
                      Learn New Spells ({newSpellIds.length} added)
                    </span>
                    <input
                      type="text"
                      value={spellQuery}
                      onChange={(e) => setSpellQuery(e.target.value)}
                      placeholder="Filter spells..."
                      className="w-44 rounded border border-border-subtle bg-canvas px-2 py-0.5 text-xs text-ink"
                    />
                  </div>
                  <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto">
                    {availableSpells.slice(0, 50).map((sp) => {
                      const picked = newSpellIds.includes(sp.id);
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() =>
                            setNewSpellIds((prev) =>
                              picked ? prev.filter((x) => x !== sp.id) : [...prev, sp.id]
                            )
                          }
                          className={`rounded border px-2 py-0.5 text-[10px] font-semibold ${
                            picked ? 'border-border-strong bg-accent text-on-accent' : 'border-border-subtle bg-canvas text-ink'
                          }`}
                        >
                          [Lv.{sp.level}] {sp.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!diff.requiresSpecializationChoice &&
                !diff.grantsAsiOrFeat &&
                !(clsDef.extraLists && clsDef.extraLists.length > 0) &&
                !after.spellcasting.hasSpellcasting && (
                  <div className="sheet-card rounded-lg p-6 text-center text-ink-muted">
                    No separate milestone picks required at {clsDef.name} Level {targetClassLvl}. Proceed to review the summary diff!
                  </div>
                )}
            </div>
          )}

          {/* STEP 4: Before vs. After Summary Diff */}
          {step === 3 && (
            <div className="space-y-3">
              <div className="sheet-card overflow-hidden rounded-lg">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border-subtle bg-elevated text-[10px] font-bold uppercase text-ink-muted">
                    <tr>
                      <th className="px-3 py-2">Metric</th>
                      <th className="px-3 py-2">Before (Lv.{before.totalLevel})</th>
                      <th className="px-3 py-2">After (Lv.{after.totalLevel})</th>
                      <th className="px-3 py-2 text-right">Delta</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    <tr>
                      <td className="px-3 py-1.5 font-bold">Total Level</td>
                      <td className="px-3 py-1.5">{before.totalLevel}</td>
                      <td className="px-3 py-1.5 font-bold text-accent">{after.totalLevel}</td>
                      <td className="px-3 py-1.5 text-right font-bold text-success">+1</td>
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5 font-bold">Max HP</td>
                      <td className="px-3 py-1.5">{before.maxHp}</td>
                      <td className="px-3 py-1.5 font-bold text-accent">{after.maxHp}</td>
                      <td className="px-3 py-1.5 text-right font-bold text-success">
                        {diff.hpDelta >= 0 ? `+${diff.hpDelta}` : diff.hpDelta}
                      </td>
                    </tr>
                    <tr>
                      <td className="px-3 py-1.5 font-bold">Proficiency Bonus</td>
                      <td className="px-3 py-1.5">+{before.proficiencyBonus}</td>
                      <td className="px-3 py-1.5 font-bold text-accent">+{after.proficiencyBonus}</td>
                      <td className="px-3 py-1.5 text-right font-bold">
                        {after.proficiencyBonus - before.proficiencyBonus > 0
                          ? `+${after.proficiencyBonus - before.proficiencyBonus}`
                          : '—'}
                      </td>
                    </tr>
                    {ABILITIES.filter((ab) => after.abilities[ab] !== before.abilities[ab]).map((ab) => (
                      <tr key={ab}>
                        <td className="px-3 py-1.5 font-bold">{ABILITY_LABELS[ab]}</td>
                        <td className="px-3 py-1.5">{before.abilities[ab]} ({formatSigned(before.modifiers[ab])})</td>
                        <td className="px-3 py-1.5 font-bold text-accent">{after.abilities[ab]} ({formatSigned(after.modifiers[ab])})</td>
                        <td className="px-3 py-1.5 text-right font-bold text-success">
                          +{after.abilities[ab] - before.abilities[ab]}
                        </td>
                      </tr>
                    ))}
                    {after.spellcasting.hasSpellcasting && (
                      <tr>
                        <td className="px-3 py-1.5 font-bold">Spell Save DC / Atk</td>
                        <td className="px-3 py-1.5">
                          DC {before.spellcasting.spellSaveDc ?? '—'} / {typeof before.spellcasting.spellAttackBonus === 'number' ? formatSigned(before.spellcasting.spellAttackBonus) : '—'}
                        </td>
                        <td className="px-3 py-1.5 font-bold text-accent">
                          DC {after.spellcasting.spellSaveDc} / {formatSigned(after.spellcasting.spellAttackBonus ?? 0)}
                        </td>
                        <td className="px-3 py-1.5 text-right font-bold text-success">
                          {before.spellcasting.spellSaveDc ? formatSigned((after.spellcasting.spellSaveDc ?? 0) - before.spellcasting.spellSaveDc) : 'New'}
                        </td>
                      </tr>
                    )}
                    {diff.resourceChanges.map((rc) => (
                      <tr key={rc.name}>
                        <td className="px-3 py-1.5 font-bold">{rc.name}</td>
                        <td className="px-3 py-1.5">{rc.before}</td>
                        <td className="px-3 py-1.5 font-bold text-accent">{rc.after}</td>
                        <td className="px-3 py-1.5 text-right font-bold text-success">Upgraded</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="sheet-card rounded-lg p-3 space-y-1.5 text-xs">
                <div>
                  <strong>Features Unlocked:</strong> {diff.unlockedFeatures.join(', ') || 'None'}
                </div>
                {fullChoice.featId && (
                  <div>
                    <strong>Feat Selected:</strong> {getFeatById(fullChoice.featId)?.name}
                  </div>
                )}
                {newSpellIds.length > 0 && (
                  <div>
                    <strong>New Spells:</strong> {newSpellIds.map((id) => SPELLS_DATA.find((s) => s.id === id)?.name ?? id).join(', ')}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-border-subtle bg-elevated px-5 py-3">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="wow-btn-secondary inline-flex items-center gap-1 rounded text-xs font-bold"
          >
            <ChevronLeft className="h-4 w-4" /> Previous
          </button>

          <span className="text-[11px] font-semibold text-ink-muted">
            Safe Undo Snapshot recorded in profile history
          </span>

          {step < WIZARD_STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
              className="wow-btn-primary inline-flex items-center gap-1 rounded text-xs font-bold"
            >
              Next <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void handleConfirm()}
              className="wow-btn-primary inline-flex items-center gap-1.5 rounded text-xs font-bold"
            >
              <ArrowUpCircle className="h-4 w-4" /> Confirm Level Up
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
