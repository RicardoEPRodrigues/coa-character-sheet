import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Dices,
  Dumbbell,
  Heart,
  Info,
  Search,
  Sparkles,
  Swords,
  Target,
  TrendingUp,
  XCircle,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  ABILITIES,
  ABILITY_LABELS,
  SKILLS,
  SKILL_LABELS,
  type AbilityKey,
  type LevelUpChoice,
} from '../../types/index.js';
import {
  applyLevelUpChoiceToState,
  CLASSES_DATA,
  computeCharacterStats,
  getClassById,
  getFeatById,
  getRaceById,
  previewLevelUp,
  SPELLS_DATA,
  TALENTS_DATA,
} from '../../engine/index.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { getClassCrestRelPath, getSpecIconRelPath } from '../../themes/assetResolver.js';
import { useInspectorStore } from '../../store/useInspectorStore.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { formatSigned, rollDie } from '../shared/sheetUtils.js';
import { HeroPreviewCard, RadioDot, WizardFrame, WizardInfoPanel } from './WizardStepper.js';
import { getAutoFactionFrameForCharacter } from '../../themes/themeRegistry.js';

const WIZARD_STEPS = [
  '1. Class & Hit Points',
  '2. Features & Scaling',
  '3. Milestone Choices',
  '4. Summary',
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

  const sumDice = (d: Record<string, number>) => Object.values(d).reduce((a, b) => a + b, 0);
  const diceLabel = (d: Record<string, number>) =>
    Object.entries(d)
      .filter(([, n]) => n > 0)
      .map(([die, n]) => `${n} ${die}`)
      .join(' + ') || '—';
  const scalingRows: { label: string; before: string; after: string; change: string }[] = (() => {
    const rows: { label: string; before: string; after: string; num?: [number, number] }[] = [
      { label: 'Total level', before: `${diff.previousLevel}`, after: `${diff.newLevel}`, num: [diff.previousLevel, diff.newLevel] },
      { label: 'Max HP', before: `${diff.previousMaxHp}`, after: `${diff.newMaxHp}`, num: [diff.previousMaxHp, diff.newMaxHp] },
      {
        label: 'Hit dice',
        before: diceLabel(before.hitDiceMax),
        after: diceLabel(after.hitDiceMax),
        num: [sumDice(before.hitDiceMax), sumDice(after.hitDiceMax)],
      },
      {
        label: 'Proficiency bonus',
        before: formatSigned(diff.previousProficiencyBonus),
        after: formatSigned(diff.newProficiencyBonus),
        num: [diff.previousProficiencyBonus, diff.newProficiencyBonus],
      },
    ];
    const bs = before.spellcasting;
    const as = after.spellcasting;
    if (as.hasSpellcasting && as.spellSaveDc !== undefined) {
      const fmt = (dc?: number, atk?: number) => (dc === undefined ? '—' : `${dc} / ${formatSigned(atk ?? 0)}`);
      rows.push({
        label: 'Spell save DC / attack',
        before: fmt(bs.spellSaveDc, bs.spellAttackBonus),
        after: fmt(as.spellSaveDc, as.spellAttackBonus),
        num: [bs.spellSaveDc ?? 0, as.spellSaveDc],
      });
    }
    for (let lvl = 1; lvl <= 9; lvl++) {
      const b = diff.spellSlotsBefore[lvl] ?? 0;
      const a = diff.spellSlotsAfter[lvl] ?? 0;
      if (a === 0 && b === 0) continue;
      rows.push({ label: `Spell slots · ${ordinalLabel(lvl)}`, before: `${b}`, after: `${a}`, num: [b, a] });
    }
    if (as.pactSlotsMax > 0) {
      rows.push({
        label: 'Pact slots',
        before: bs.pactSlotsMax ? `${bs.pactSlotsMax} × ${ordinalLabel(bs.pactSlotLevel)}` : '—',
        after: `${as.pactSlotsMax} × ${ordinalLabel(as.pactSlotLevel)}`,
      });
    }
    for (const rc of diff.resourceChanges) {
      const nb = Number(rc.before);
      const na = Number(rc.after);
      rows.push({
        label: rc.name,
        before: rc.before,
        after: rc.after,
        ...(Number.isFinite(nb) && Number.isFinite(na) ? { num: [nb, na] as [number, number] } : {}),
      });
    }
    return rows.map((r) => ({
      label: r.label,
      before: r.before,
      after: r.after,
      change:
        r.before === r.after
          ? '—'
          : r.num && r.num[1] !== r.num[0]
            ? formatSigned(r.num[1] - r.num[0])
            : 'New',
    }));
  })();

  const race = getRaceById(activeCharacter.raceId);
  const summaryLineage = [
    race?.name,
    `${clsDef.name} ${targetClassLvl}`,
    (clsDef.specializations.find((sp) => sp.id === specializationId) ?? activeSpecObj)?.name,
  ].filter((x): x is string => Boolean(x));

  const summaryChanges: { icon: LucideIcon; label: string; before: string; after: string }[] = [
    { icon: TrendingUp, label: 'Level', before: `${diff.previousLevel}`, after: `${diff.newLevel}` },
    { icon: Heart, label: 'Max HP', before: `${before.maxHp}`, after: `${after.maxHp}` },
    { icon: Dices, label: 'Hit dice', before: diceLabel(before.hitDiceMax), after: diceLabel(after.hitDiceMax) },
  ];
  if (after.proficiencyBonus !== before.proficiencyBonus) {
    summaryChanges.push({
      icon: Award,
      label: 'Proficiency bonus',
      before: formatSigned(before.proficiencyBonus),
      after: formatSigned(after.proficiencyBonus),
    });
  }
  for (const ab of ABILITIES) {
    if (after.abilities[ab] === before.abilities[ab]) continue;
    summaryChanges.push({
      icon: Dumbbell,
      label: ABILITY_LABELS[ab],
      before: `${before.abilities[ab]} (${formatSigned(before.modifiers[ab])})`,
      after: `${after.abilities[ab]} (${formatSigned(after.modifiers[ab])})`,
    });
  }
  for (const sk of SKILLS) {
    if (after.skills[sk].bonus === before.skills[sk].bonus) continue;
    summaryChanges.push({
      icon: Target,
      label: SKILL_LABELS[sk],
      before: formatSigned(before.skills[sk].bonus),
      after: formatSigned(after.skills[sk].bonus),
    });
  }
  for (const atk of after.weaponAttacks) {
    const prev = before.weaponAttacks.find((w) => w.instanceId === atk.instanceId);
    if (!prev || (prev.attackBonus === atk.attackBonus && prev.damageExpression === atk.damageExpression)) continue;
    summaryChanges.push({
      icon: Swords,
      label: `Attack · ${atk.name}`,
      before: `${formatSigned(prev.attackBonus)} · ${prev.damageExpression}`,
      after: `${formatSigned(atk.attackBonus)} · ${atk.damageExpression}`,
    });
  }
  for (const row of scalingRows) {
    if (row.before === row.after) continue;
    if (['Total level', 'Max HP', 'Hit dice', 'Proficiency bonus'].includes(row.label)) continue;
    summaryChanges.push({ icon: Zap, label: row.label, before: row.before, after: row.after });
  }

  const summaryGained: string[] = [];
  if (diff.grantsAsiOrFeat && milestoneMode === 'asi' && asiPayload) {
    summaryGained.push(
      `Ability Score Improvement · ${Object.entries(asiPayload)
        .map(([ab, n]) => `${ab.toUpperCase()} +${n}`)
        .join(', ')}`
    );
  }
  if (fullChoice.featId) summaryGained.push(`Feat · ${getFeatById(fullChoice.featId)?.name ?? fullChoice.featId}`);
  if (diff.requiresSpecializationChoice && specializationId) {
    const sp = clsDef.specializations.find((x) => x.id === specializationId);
    if (sp) summaryGained.push(`Specialization · ${sp.name}`);
  }
  for (const f of diff.unlockedFeatures) {
    if (!/ability score improvement/i.test(f)) summaryGained.push(f);
  }
  for (const list of clsDef.extraLists ?? []) {
    for (const id of selectedOptions[list.id] ?? []) {
      const item = list.items.find((i) => i.id === id);
      if (item) summaryGained.push(`${list.name} · ${item.name}`);
    }
  }
  for (const id of newSpellIds) {
    summaryGained.push(`Spell · ${SPELLS_DATA.find((sp) => sp.id === id)?.name ?? id}`);
  }

  const selectClass = (id: string) => {
    const nextCls = getClassById(id);
    setClassId(id);
    if (nextCls) setRolledHp(nextCls.hitDie / 2 + 1);
    const existing = activeCharacter.classes.find((c) => c.classId === id);
    setSpecializationId(existing?.specializationId ?? nextCls?.specializations[0]?.id ?? '');
  };

  const handleConfirm = async () => {
    await commitActiveLevelUp(fullChoice);
    closeLevelUp();
  };

  const aside = (
    <>
      <HeroPreviewCard
        name={activeCharacter.name}
        subtitle={[clsDef.name, activeSpecObj?.name].filter(Boolean).join(' · ')}
        faction={getAutoFactionFrameForCharacter(activeCharacter)}
        levelBadge={`LV ${diff.newLevel}`}
        portrait={activeCharacter.portraitDataUrl || undefined}
        stats={[
          { label: 'HP', value: `${diff.previousMaxHp} → ${diff.newMaxHp}` },
          { label: 'AC', value: after.armorClass },
          { label: 'PB', value: formatSigned(diff.newProficiencyBonus) },
        ]}
        footer={step === WIZARD_STEPS.length - 1 ? 'Ready to apply' : 'Leveling up…'}
      />
      <WizardInfoPanel title={`Coming at ${clsDef.name} ${targetClassLvl}`}>
        {diff.unlockedFeatures.length + diff.unlockedSubclasses.length + diff.resourceChanges.length === 0 &&
        !diff.grantsAsiOrFeat ? (
          <p>No new features at this level.</p>
        ) : (
          <ul className="list-disc space-y-1 pl-4">
            {[...diff.unlockedFeatures, ...diff.unlockedSubclasses].map((f) => (
              <li key={f}>{f}</li>
            ))}
            {diff.grantsAsiOrFeat && <li>Ability score improvement or feat</li>}
            {diff.resourceChanges.map((r) => (
              <li key={r.name}>
                {r.name}: {r.before} → <span className="text-text">{r.after}</span>
              </li>
            ))}
          </ul>
        )}
      </WizardInfoPanel>
      <p className="text-[11px] leading-relaxed text-text-muted">
        You can undo this from the sheet menu (Revert last level).
      </p>
    </>
  );

  return (
    <WizardFrame
      backLabel="Sheet"
      title={`Level up · ${activeCharacter.name}`}
      titleBadge={
        <span className="pill-accent">
          LV {before.totalLevel} → LV {diff.newLevel}
        </span>
      }
      onClose={closeLevelUp}
      steps={WIZARD_STEPS}
      current={step}
      onSelectStep={setStep}
      aside={aside}
      asideTitle="After this level"
      nextLabel={WIZARD_STEPS[step + 1]?.replace(/^\d+\.\s*/, '')}
      onBack={() => setStep((s) => Math.max(0, s - 1))}
      onNext={() => setStep((s) => Math.min(WIZARD_STEPS.length - 1, s + 1))}
      finishLabel="Apply level up"
      onFinish={() => void handleConfirm()}
    >
      <div className="space-y-4 text-xs">
          {/* STEP 1: Class & HP */}
          {step === 0 && (
            <div className="space-y-6">
              <section className="space-y-3">
                <h3 className="sheet-section-title">Class to advance</h3>
                {activeCharacter.classes.map((entry, idx) => {
                  const c = getClassById(entry.classId);
                  if (!c) return null;
                  const spec = c.specializations.find((sp) => sp.id === entry.specializationId);
                  const selected = classId === c.id;
                  const maxed = entry.level >= 20;
                  return (
                    <button
                      key={c.id}
                      type="button"
                      disabled={maxed}
                      onClick={() => selectClass(c.id)}
                      className={`flex w-full items-center gap-3.5 rounded-md border px-4 py-3.5 text-left transition disabled:opacity-50 ${
                        selected ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                      }`}
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent">
                        <CrestImage
                          relPath={getClassCrestRelPath(c.id)}
                          fallbackKey={c.id === 'evoker' ? 'evoker' : 'default'}
                          alt=""
                          className="h-7 w-7 object-contain"
                        />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-base font-semibold text-text">
                          {[c.name, spec?.name].filter(Boolean).join(' · ')}
                        </span>
                        <span className="block text-xs text-text-muted">
                          {idx === 0 ? 'Primary class' : 'Multiclass'} · d{c.hitDie} hit die
                        </span>
                      </span>
                      <span className="flex items-center gap-2 text-base text-text-muted">
                        Lv {entry.level} <ArrowRight className="h-4 w-4 text-accent-text" />
                        <span className="text-lg font-bold text-accent-text">Lv {entry.level + 1}</span>
                      </span>
                    </button>
                  );
                })}

                <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
                  <span className="text-[13px] font-semibold text-text">Or multiclass into…</span>
                  <span className="text-xs text-text-muted">Prerequisites checked against your scores</span>
                </div>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {visibleClasses
                    .filter((c) => !activeCharacter.classes.some((x) => x.classId === c.id))
                    .map((c) => {
                      const req = c.multiclassRequirement;
                      const checks = req.abilities.map((a) => ({ ...a, ok: before.abilities[a.ability] >= a.min }));
                      const met = checks.length === 0 || (req.mode === 'and' ? checks.every((x) => x.ok) : checks.some((x) => x.ok));
                      const reqText =
                        checks.map((a) => `${a.ability.toUpperCase()} ${a.min}`).join(req.mode === 'and' ? ' & ' : ' / ') ||
                        'No prerequisite';
                      const selected = classId === c.id;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => selectClass(c.id)}
                          className={`rounded-md border px-3.5 py-2.5 text-left transition ${
                            selected ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                          } ${met || selected ? '' : 'opacity-60'}`}
                        >
                          <span className="flex items-center gap-2 text-[13px] font-semibold text-text">
                            <CrestImage
                              relPath={getClassCrestRelPath(c.id)}
                              fallbackKey={c.id === 'evoker' ? 'evoker' : 'default'}
                              alt=""
                              className="h-4 w-4 object-contain"
                            />
                            {c.name}
                          </span>
                          <span className="mt-1 flex items-center gap-1 text-[11px] text-text-muted">
                            {met ? (
                              <CheckCircle2 className="h-3 w-3 text-success" />
                            ) : (
                              <XCircle className="h-3 w-3 text-danger" />
                            )}
                            {reqText} · {met ? 'met' : 'not met'}
                          </span>
                        </button>
                      );
                    })}
                </div>
                {currentClassLvl === 0 && (
                  <p className="rounded-md border border-border bg-surface px-3.5 py-2.5 text-xs text-text-muted">
                    Multiclassing into <span className="font-semibold text-text">{clsDef.name}</span> grants:{' '}
                    {clsDef.multiclassRequirement.proficienciesGained.join(', ') || 'no extra proficiencies'}.
                  </p>
                )}
              </section>

              <section className="space-y-3">
                <h3 className="sheet-section-title">Hit points</h3>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={hpMethod === 'average'}
                    onClick={() => setHpMethod('average')}
                    className={`flex items-start gap-3 rounded-md border px-4 py-3.5 text-left transition ${
                      hpMethod === 'average' ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                    }`}
                  >
                    <RadioDot on={hpMethod === 'average'} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-text">Take the average</span>
                      <span className="block text-xs text-text-muted">
                        {clsDef.hitDie / 2 + 1} (d{clsDef.hitDie} average) {formatSigned(after.modifiers.con)} CON
                      </span>
                    </span>
                    {hpMethod === 'average' && (
                      <span className="font-display text-2xl font-bold text-accent-text">{formatSigned(diff.hpDelta)}</span>
                    )}
                  </button>

                  <div
                    role="radio"
                    tabIndex={0}
                    aria-checked={hpMethod === 'roll'}
                    onClick={() => setHpMethod('roll')}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setHpMethod('roll');
                    }}
                    className={`flex cursor-pointer items-start gap-3 rounded-md border px-4 py-3.5 text-left transition ${
                      hpMethod === 'roll' ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                    }`}
                  >
                    <RadioDot on={hpMethod === 'roll'} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[13px] font-semibold text-text">Roll the hit die</span>
                      <span className="block text-xs text-text-muted">
                        1d{clsDef.hitDie} {formatSigned(after.modifiers.con)} CON · results below 1 count as 1
                      </span>
                      <span className="mt-2.5 flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={clsDef.hitDie}
                          value={rolledHp}
                          aria-label="Hit die result"
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            setHpMethod('roll');
                            setRolledHp(Math.max(1, Math.min(clsDef.hitDie, Number(e.target.value) || 1)));
                          }}
                          className="wow-input h-8 w-14 text-center font-bold"
                        />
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
                          className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border-strong px-2.5 text-xs font-medium text-text hover:border-accent"
                        >
                          <Dices className="h-3.5 w-3.5" /> Roll d{clsDef.hitDie}
                        </button>
                      </span>
                    </span>
                    {hpMethod === 'roll' && (
                      <span className="font-display text-2xl font-bold text-accent-text">{formatSigned(diff.hpDelta)}</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-md border border-border bg-surface px-4 py-3">
                  <span className="text-[13px] text-text-muted">Max HP</span>
                  <span className="text-xl font-bold text-text-muted">{before.maxHp}</span>
                  <ArrowRight className="h-4 w-4 text-text-muted" />
                  <span className="text-xl font-bold text-text">{diff.newMaxHp}</span>
                  <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-success">
                    {formatSigned(diff.hpDelta)}
                  </span>
                </div>
              </section>
            </div>
          )}

          {/* STEP 2: Unlocked Features & Resource Scaling */}
          {step === 1 && (
            <div className="space-y-6">
              <section className="space-y-3">
                <h3 className="sheet-section-title">Features unlocked</h3>
                {diff.unlockedFeatures.length + diff.unlockedSubclasses.length === 0 ? (
                  <p className="rounded-md border border-border bg-surface px-4 py-3.5 text-[13px] text-text-muted">
                    No new features at {clsDef.name} {targetClassLvl}. Standard spell, slot and HP progression applies.
                  </p>
                ) : (
                  [...diff.unlockedFeatures, ...diff.unlockedSubclasses].map((featName) => {
                    const isChoice = /ability score improvement/i.test(featName);
                    const isSub = diff.unlockedSubclasses.includes(featName);
                    return (
                      <div key={featName} className="flex gap-3.5 rounded-md border border-accent bg-surface-2 px-4 py-3.5">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-surface text-accent-text">
                          {isChoice ? <TrendingUp className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[15px] font-semibold text-text">{featName}</span>
                            <span className="rounded border border-border-strong px-1.5 py-px font-display text-[9px] font-bold uppercase tracking-[0.12em] text-text-muted">
                              {isChoice ? 'Choice' : isSub ? 'Specialization' : 'Feature'}
                            </span>
                            <span className="ml-auto text-[11px] text-accent-text">
                              {clsDef.name} {targetClassLvl}
                            </span>
                          </div>
                          <p className="mt-1 text-xs leading-relaxed text-text-muted">
                            {isChoice
                              ? `${resolveFeatureDescription(featName)} You'll choose in the next step.`
                              : resolveFeatureDescription(featName)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </section>

              <section className="space-y-3">
                <h3 className="sheet-section-title">Scaling</h3>
                <div className="overflow-hidden rounded-md border border-border">
                  <table className="w-full text-[13px]">
                    <thead className="bg-surface-2">
                      <tr className="text-left">
                        <th className="tile-label px-4 py-2.5 font-normal">Metric</th>
                        <th className="tile-label w-[18%] px-3 py-2.5 font-normal">Before</th>
                        <th className="tile-label w-[18%] px-3 py-2.5 font-normal">After</th>
                        <th className="tile-label w-[14%] px-3 py-2.5 font-normal">Change</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scalingRows.map((row) => (
                        <tr key={row.label} className="border-t border-border bg-surface">
                          <td className="px-4 py-2.5 font-medium text-text">{row.label}</td>
                          <td className="px-3 py-2.5 text-text-muted">{row.before}</td>
                          <td className={`px-3 py-2.5 ${row.before === row.after ? 'text-text-muted' : 'font-bold text-text'}`}>
                            {row.after}
                          </td>
                          <td className={`px-3 py-2.5 font-semibold ${row.change === '—' ? 'text-text-muted' : 'text-success'}`}>
                            {row.change}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            </div>
          )}

          {/* STEP 3: Milestone Choices */}
          {step === 2 && (
            <div className="space-y-6">
              {diff.requiresSpecializationChoice && (
                <section className="space-y-3">
                  <h3 className="sheet-section-title">
                    Specialization · {clsDef.name} {clsDef.subclassLevel}
                  </h3>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    {visibleSpecs.map((sp) => {
                      const active = specializationId === sp.id;
                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => setSpecializationId(sp.id)}
                          className={`flex items-start gap-3 rounded-md border px-3.5 py-3 text-left transition ${
                            active ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                          }`}
                        >
                          <CrestImage
                            relPath={getSpecIconRelPath(sp.id, clsDef.id)}
                            fallbackKey={clsDef.id === 'evoker' ? 'evoker' : 'default'}
                            alt=""
                            className="h-8 w-8 shrink-0 rounded object-contain"
                          />
                          <span className="min-w-0 flex-1">
                            <span className="block text-[13px] font-semibold text-text">{sp.name}</span>
                            {sp.shortSummary && (
                              <span className="mt-0.5 line-clamp-2 block text-xs text-text-muted">{sp.shortSummary}</span>
                            )}
                          </span>
                          {active && <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-text" />}
                        </button>
                      );
                    })}
                  </div>
                </section>
              )}

              {diff.grantsAsiOrFeat && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="sheet-section-title">
                      {milestoneMode === 'asi' ? 'Ability score improvement' : 'Choose a feat'}
                    </h3>
                    <div className="seg" role="group" aria-label="Improvement type">
                      {(
                        [
                          ['plus2', '+2 to one'],
                          ['split', '+1 to two'],
                          ['feat', 'Take a feat'],
                        ] as const
                      ).map(([key, label]) => {
                        const pressed = key === 'feat' ? milestoneMode === 'feat' : milestoneMode === 'asi' && asiMode === key;
                        return (
                          <button
                            key={key}
                            type="button"
                            aria-pressed={pressed}
                            className="seg-item"
                            onClick={() => {
                              if (key === 'feat') {
                                setMilestoneMode('feat');
                              } else {
                                setMilestoneMode('asi');
                                setAsiMode(key);
                                if (key === 'split' && asiSecondary === asiPrimary) {
                                  setAsiSecondary(ABILITIES.find((a) => a !== asiPrimary) ?? 'con');
                                }
                              }
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {milestoneMode === 'asi' ? (
                    <>
                      <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
                        {ABILITIES.map((ab) => {
                          const bonus = asiPayload?.[ab] ?? 0;
                          const picked = bonus > 0;
                          return (
                            <button
                              key={ab}
                              type="button"
                              aria-pressed={picked}
                              aria-label={`${ABILITY_LABELS[ab]} ${before.abilities[ab]}`}
                              onClick={() => {
                                if (asiMode === 'plus2') {
                                  setAsiPrimary(ab);
                                } else if (!picked) {
                                  setAsiSecondary(asiPrimary);
                                  setAsiPrimary(ab);
                                }
                              }}
                              className={`rounded-md border px-2 py-3 text-center transition ${
                                picked ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                              }`}
                            >
                              <span className="tile-label block">{ab.toUpperCase()}</span>
                              <span className="mt-1 flex items-center justify-center gap-1.5">
                                {picked ? (
                                  <>
                                    <span className="text-sm text-text-muted">{before.abilities[ab]}</span>
                                    <ArrowRight className="h-3.5 w-3.5 text-text-muted" />
                                    <span className="text-xl font-bold text-accent-text">{after.abilities[ab]}</span>
                                  </>
                                ) : (
                                  <span className="text-xl font-bold text-text">{before.abilities[ab]}</span>
                                )}
                              </span>
                              <span className="mt-1 block text-[11px] text-text-muted">
                                {picked ? `+${bonus} · mod ${formatSigned(after.modifiers[ab])}` : 'click to add'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                      <p className="text-xs text-text-muted">
                        {asiMode === 'plus2'
                          ? 'Pick one ability to raise by 2.'
                          : 'Pick two abilities to raise by 1 each. Clicking a third replaces the older pick.'}
                      </p>
                    </>
                  ) : (
                    <div className="space-y-3">
                      <label className="flex h-9 items-center gap-2 rounded-md border border-border-strong bg-surface px-3 focus-within:border-accent">
                        <Search className="h-4 w-4 text-text-muted" />
                        <input
                          type="text"
                          value={featQuery}
                          onChange={(e) => setFeatQuery(e.target.value)}
                          placeholder="Search feats / talents..."
                          className="input-plain flex-1 text-[13px] placeholder:text-text-muted"
                        />
                      </label>
                      <div className="grid max-h-[340px] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                        {availableFeats.slice(0, 60).map((f) => {
                          const picked = featId === f.id;
                          return (
                            <button
                              key={f.id}
                              type="button"
                              aria-pressed={picked}
                              onClick={() => {
                                setFeatId(f.id);
                                if (f.asiOptions?.from?.[0]) setFeatAsiAb(f.asiOptions.from[0]);
                              }}
                              className={`rounded-md border px-3.5 py-3 text-left transition ${
                                picked ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                              }`}
                            >
                              <span className="flex items-center gap-2 text-[13px] font-semibold text-text">
                                <span className="min-w-0 flex-1 truncate">{f.name}</span>
                                {picked && <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-text" />}
                              </span>
                              <span className="mt-1 line-clamp-2 block text-xs text-text-muted">{f.description}</span>
                            </button>
                          );
                        })}
                      </div>
                      {featId && getFeatById(featId)?.asiOptions && (
                        <div className="flex items-center gap-2 text-[13px]">
                          <span className="font-semibold text-text">Feat ability bonus</span>
                          <select
                            value={featAsiAb}
                            onChange={(e) => setFeatAsiAb(e.target.value as AbilityKey)}
                            className="wow-input h-8 w-auto"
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
                </section>
              )}

              {clsDef.extraLists?.map((list) => {
                const already = new Set(classEntry?.selectedOptions?.[list.id] ?? []);
                const newlyPicked = selectedOptions[list.id] ?? [];
                const items = list.items.filter((i) => !already.has(i.id));
                if (items.length === 0) return null;
                return (
                  <section key={list.id} className="space-y-3">
                    <h3 className="sheet-section-title">
                      Optional {list.name}
                      {newlyPicked.length > 0 ? ` · ${newlyPicked.length} selected` : ''}
                    </h3>
                    <div className="grid max-h-[280px] grid-cols-1 gap-3 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((item) => {
                        const picked = newlyPicked.includes(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={picked}
                            onClick={() =>
                              setSelectedOptions((prev) => ({
                                ...prev,
                                [list.id]: picked
                                  ? (prev[list.id] ?? []).filter((x) => x !== item.id)
                                  : [...(prev[list.id] ?? []), item.id],
                              }))
                            }
                            className={`rounded-md border px-3.5 py-3 text-left transition ${
                              picked ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                            }`}
                          >
                            <span className="flex items-center gap-2 text-[13px] font-semibold text-text">
                              <span className="min-w-0 flex-1 truncate">{item.name}</span>
                              {picked && <CheckCircle2 className="h-4 w-4 shrink-0 text-accent-text" />}
                            </span>
                            {(item.prerequisite || item.cost) && (
                              <span className="mt-0.5 block text-[11px] text-accent-text">
                                {[item.prerequisite, item.cost].filter(Boolean).join(' · ')}
                              </span>
                            )}
                            <span className="mt-1 line-clamp-2 block text-xs text-text-muted">{item.description}</span>
                          </button>
                        );
                      })}
                    </div>
                  </section>
                );
              })}

              {after.spellcasting.hasSpellcasting && (
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="sheet-section-title">New spells · {newSpellIds.length} selected</h3>
                    <label className="flex h-8 w-56 items-center gap-2 rounded-md border border-border-strong bg-surface px-2.5 focus-within:border-accent">
                      <Search className="h-3.5 w-3.5 text-text-muted" />
                      <input
                        type="text"
                        value={spellQuery}
                        onChange={(e) => setSpellQuery(e.target.value)}
                        placeholder="Filter spells..."
                        className="input-plain flex-1 text-xs placeholder:text-text-muted"
                      />
                    </label>
                  </div>
                  {availableSpells.length === 0 ? (
                    <p className="text-[13px] text-text-muted">No new {clsDef.name} spells available to learn at this level.</p>
                  ) : (
                    <div className="grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1 lg:grid-cols-3">
                      {availableSpells.slice(0, 60).map((sp) => {
                        const picked = newSpellIds.includes(sp.id);
                        return (
                          <button
                            key={sp.id}
                            type="button"
                            aria-pressed={picked}
                            onClick={() =>
                              setNewSpellIds((prev) => (picked ? prev.filter((x) => x !== sp.id) : [...prev, sp.id]))
                            }
                            className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left text-[13px] transition ${
                              picked ? 'border-accent bg-surface-2 text-text' : 'border-border bg-surface text-text hover:border-border-strong'
                            }`}
                          >
                            <span className="w-7 shrink-0 rounded bg-surface-2 py-px text-center text-[10px] font-bold text-text-muted">
                              {sp.level === 0 ? 'C' : sp.level}
                            </span>
                            <span className="min-w-0 flex-1 truncate">{sp.name}</span>
                            {picked && <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-accent-text" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

              {!diff.requiresSpecializationChoice &&
                !diff.grantsAsiOrFeat &&
                !(clsDef.extraLists && clsDef.extraLists.length > 0) &&
                !after.spellcasting.hasSpellcasting && (
                  <p className="rounded-md border border-border bg-surface px-4 py-6 text-center text-[13px] text-text-muted">
                    No milestone picks at {clsDef.name} {targetClassLvl}. Continue to the summary.
                  </p>
                )}
            </div>
          )}

          {/* STEP 4: Before vs. After Summary Diff */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="nameplate hero-nameplate">
                <div className="flex items-center gap-4">
                  <span className="nameplate-gem" aria-hidden="true" />
                  <span className="nameplate-rule" aria-hidden="true" />
                  <span className="nameplate-name hero-name text-race-on-banner">{activeCharacter.name}</span>
                  <span className="nameplate-rule" aria-hidden="true" />
                  <span className="nameplate-gem" aria-hidden="true" />
                </div>
                <div className="hero-lineage">
                  {summaryLineage.map((part, i) => (
                    <span key={`${part}-${i}`} className="flex items-center gap-3">
                      {i > 0 && <span aria-hidden="true">·</span>}
                      {part}
                    </span>
                  ))}
                </div>
              </div>
              <p className="flex items-center justify-center gap-2 text-[13px] text-text-muted">
                <Sparkles className="h-4 w-4 text-accent-text" />
                {activeCharacter.name} reaches level {diff.newLevel}. Review the changes, then apply them to the sheet.
              </p>

              <section className="space-y-3">
                <div className="sheet-section">
                  <h3 className="sheet-section-title">Changes</h3>
                </div>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {summaryChanges.map((c) => (
                    <div key={c.label} className="flex items-center gap-3 rounded-md border border-border bg-surface px-4 py-2.5">
                      <c.icon className="h-4 w-4 shrink-0 text-text-muted" />
                      <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-text">{c.label}</span>
                      <span className="text-[13px] text-text-muted">{c.before}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent-text" />
                      <span className="text-[13px] font-bold text-accent-text">{c.after}</span>
                    </div>
                  ))}
                </div>
              </section>

              {summaryGained.length > 0 && (
                <section className="space-y-3">
                  <div className="sheet-section">
                    <h3 className="sheet-section-title">Gained</h3>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {summaryGained.map((g) => (
                      <span key={g} className="pill-accent">
                        {g}
                      </span>
                    ))}
                  </div>
                </section>
              )}

              <p className="flex items-center gap-2 text-xs text-text-muted">
                <Info className="h-3.5 w-3.5 shrink-0" />
                Your level {before.totalLevel} sheet is kept, so you can revert this level later from the sheet&apos;s ☰ menu.
              </p>
            </div>
          )}
        </div>
    </WizardFrame>
  );
}

function ordinalLabel(n: number): string {
  const suffix = n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

