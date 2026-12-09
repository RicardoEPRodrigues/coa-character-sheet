import { useMemo, useState } from 'react';
import { ABILITIES, type AbilityKey, type AbilityScoreMethod, type CharacterState, type FactionId, type ThemeMode } from '../../types/index.js';
import {
  computeCharacterStats,
  getBackgroundById,
  getClassById,
  getRaceById,
  getSpecialHeritageById,
  getSubraceById,
} from '../../engine/index.js';
import { getAutoFactionFrameForCharacter, getAutoThemeForCharacter } from '../../themes/themeRegistry.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { formatSigned, sumAbilityBonuses } from '../shared/sheetUtils.js';
import { WizardStepIdentity, type WizardIdentityState } from './WizardStepIdentity.js';
import { WizardStepClass, type WizardClassState } from './WizardStepClass.js';
import { WizardStepAbilities } from './WizardStepAbilities.js';
import { buildStarterKitForClass, WizardStepDetails, type WizardDetailsState } from './WizardStepDetails.js';
import { WizardStepSummary, WizardThemePanel } from './WizardStepSummary.js';
import { HeroPreviewCard, WizardFrame, WizardInfoPanel } from './WizardStepper.js';

const STEPS = [
  '1. Identity & Race',
  '2. Class & Spec',
  '3. Ability Scores',
  '4. Background & Gear',
  '5. Summary & Theme',
] as const;

export function CharacterBuilderWizard({ open, onClose }: { open: boolean; onClose: () => void }) {
  const createFullCharacter = useProfileStore((s) => s.createFullCharacter);

  const [step, setStep] = useState(0);
  const [identity, setIdentity] = useState<WizardIdentityState>({
    name: '',
    playerName: 'Adventurer',
    alignment: 'Neutral Good',
    startingLevel: 1,
    faction: 'alliance',
    raceId: 'human',
    subraceId: 'stormwind_human',
    specialHeritageId: '',
    useTashaCustomOrigin: false,
    tashaPattern: '2_1',
    tashaPrimaryAb: 'str',
    tashaSecondaryAb: 'con',
    tashaThirdAb: 'dex',
    raceChoicePick: ['str', 'con', 'dex'],
    subraceChoicePick: [],
    extendedContentEnabled: false,
    unrestrictedClassRace: false,
  });

  const [classState, setClassState] = useState<WizardClassState>({
    classId: 'warrior',
    specializationId: 'arms',
    selectedOptions: {},
    unrestrictedClassRace: false,
  });

  const [abilityMethod, setAbilityMethod] = useState<AbilityScoreMethod>('standard_array');
  const [baseAbilities, setBaseAbilities] = useState<Record<AbilityKey, number>>({
    str: 15,
    dex: 13,
    con: 14,
    int: 8,
    wis: 12,
    cha: 10,
  });

  const [details, setDetails] = useState<WizardDetailsState>({
    backgroundId: 'soldier',
    customBackground: {
      name: '',
      skillProficiencies: ['arcana', 'history'],
      toolProficiencies: [],
      languages: [],
      featureName: '',
      featureDescription: '',
    },
    chosenClassSkills: ['athletics', 'perception'],
    extraLanguages: [],
    professions: [],
    equipmentMode: 'starter_kit',
    inventory: buildStarterKitForClass('warrior'),
    startingGp: 15,
    knownSpellIds: [],
  });

  const [themeOverride, setThemeOverride] = useState<{ themeId: string; mode: ThemeMode } | null>(null);
  const [factionFrameOverride, setFactionFrameOverride] = useState<FactionId | null>(null);

  const raceDef = getRaceById(identity.raceId);
  const heritageDef = getSpecialHeritageById(identity.specialHeritageId || undefined);
  const subraceDef = heritageDef ? undefined : getSubraceById(identity.raceId, identity.subraceId);
  const classDef = getClassById(classState.classId)!;

  const computedRacialChoices = useMemo(() => {
    const pickMap: Partial<Record<AbilityKey, number>> = {};
    const raceRule = raceDef?.asi.choices?.[0];
    if (raceRule && !identity.useTashaCustomOrigin) {
      for (let i = 0; i < raceRule.count; i++) {
        const ab = identity.raceChoicePick[i];
        if (ab) pickMap[ab] = (pickMap[ab] ?? 0) + raceRule.amount;
      }
    }
    const subRule = (heritageDef?.asi ?? subraceDef?.asi)?.choices?.[0];
    if (subRule && !identity.useTashaCustomOrigin) {
      for (let i = 0; i < subRule.count; i++) {
        const ab = identity.subraceChoicePick[i];
        if (ab) pickMap[ab] = (pickMap[ab] ?? 0) + subRule.amount;
      }
    }
    return pickMap;
  }, [raceDef, heritageDef, subraceDef, identity]);

  const tashaMap = useMemo(() => {
    if (!identity.useTashaCustomOrigin) return undefined;
    const m: Partial<Record<AbilityKey, number>> = {};
    if (identity.tashaPattern === '2_1') {
      m[identity.tashaPrimaryAb] = 2;
      m[identity.tashaSecondaryAb] = 1;
    } else {
      m[identity.tashaPrimaryAb] = 1;
      m[identity.tashaSecondaryAb] = 1;
      m[identity.tashaThirdAb] = 1;
    }
    return m;
  }, [identity]);

  const previewRacialBonuses = useMemo(() => {
    if (identity.useTashaCustomOrigin) return tashaMap ?? {};
    return sumAbilityBonuses(
      raceDef?.asi.fixed,
      heritageDef?.asi.fixed ?? subraceDef?.asi.fixed,
      computedRacialChoices
    );
  }, [identity.useTashaCustomOrigin, tashaMap, raceDef, heritageDef, subraceDef, computedRacialChoices]);

  const autoThemeId = getAutoThemeForCharacter({
    raceId: identity.raceId,
    subraceId: identity.subraceId,
    specialHeritageId: identity.specialHeritageId || undefined,
    faction: identity.faction,
  });
  const activeThemeId = themeOverride?.themeId ?? autoThemeId;
  const activeThemeMode = themeOverride?.mode ?? 'auto';
  const factionFrame: FactionId = factionFrameOverride ?? getAutoFactionFrameForCharacter({ faction: identity.faction });

  const draftCharacter: CharacterState = useMemo(() => {
    const isCustomBg = details.backgroundId === 'custom';
    const bg = isCustomBg ? undefined : getBackgroundById(details.backgroundId);
    const skillProfs: CharacterState['skillProficiencies'] = {};
    const bgSkills = isCustomBg ? details.customBackground.skillProficiencies : bg?.skillProficiencies ?? [];
    for (const sk of bgSkills) skillProfs[sk] = 1;
    for (const sk of details.chosenClassSkills) skillProfs[sk] = 1;

    const lvl = Math.max(1, Math.min(20, identity.startingLevel));
    const avgPerLvl = classDef.hitDie / 2 + 1;
    const hpRolls = Array.from({ length: lvl }, (_, idx) => (idx === 0 ? classDef.hitDie : avgPerLvl));
    const conTotal = baseAbilities.con + (previewRacialBonuses.con ?? 0);
    const conMod = Math.floor((conTotal - 10) / 2);
    const estMaxHp = Math.max(lvl, classDef.hitDie + avgPerLvl * (lvl - 1) + conMod * lvl);

    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `char_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`
        : `char_${Math.random().toString(36).slice(2, 14)}`;

    return {
      id,
      name: identity.name.trim() || `${subraceDef?.name ?? raceDef?.name ?? 'Azerothian'} ${classDef.name}`,
      playerName: identity.playerName.trim() || 'Adventurer',
      alignment: identity.alignment,
      xp: 0,
      faction: identity.faction,
      raceId: identity.raceId,
      ...(identity.subraceId && !identity.specialHeritageId ? { subraceId: identity.subraceId } : {}),
      ...(identity.specialHeritageId ? { specialHeritageId: identity.specialHeritageId } : {}),
      useTashaCustomOrigin: identity.useTashaCustomOrigin,
      ...(tashaMap ? { tashaAsi: tashaMap } : {}),
      ...(Object.keys(computedRacialChoices).length > 0 ? { subraceAsiChoices: computedRacialChoices } : {}),
      extendedContentEnabled: identity.extendedContentEnabled || classDef.id === 'evoker',
      themePreference: {
        factionThemeMode: factionFrameOverride ? 'manual' : 'auto',
        factionThemeId: factionFrameOverride ?? getAutoFactionFrameForCharacter({ faction: identity.faction }),
        themeId: activeThemeId,
        mode: activeThemeMode,
      },
      classes: [
        {
          classId: classDef.id,
          level: lvl,
          ...(lvl >= classDef.subclassLevel && classState.specializationId
            ? { specializationId: classState.specializationId }
            : {}),
          ...(Object.keys(classState.selectedOptions).length > 0
            ? { selectedOptions: classState.selectedOptions }
            : {}),
        },
      ],
      backgroundId: details.backgroundId,
      ...(details.backgroundId === 'custom' ? { customBackground: details.customBackground } : {}),
      abilityScoreMethod: abilityMethod,
      baseAbilities,
      asiLevels: {},
      featIds: [],
      featAsiChoices: {},
      skillProficiencies: skillProfs,
      savingThrowProficiencies: [],
      extraLanguages: [
        ...new Set([
          ...(details.backgroundId === 'custom' ? details.customBackground.languages : []),
          ...details.extraLanguages,
        ]),
      ],
      extraToolProficiencies:
        details.backgroundId === 'custom' ? details.customBackground.toolProficiencies : bg?.toolProficiencies ?? [],
      hpRolls,
      currentHp: estMaxHp,
      tempHp: 0,
      hitDiceUsed: { d4: 0, d6: 0, d8: 0, d10: 0, d12: 0 },
      deathSaves: { successes: 0, failures: 0 },
      inspiration: false,
      resourceCurrent: {},
      spellSlotsUsed: {},
      pactSlotsUsed: 0,
      knownSpellIds: details.knownSpellIds,
      preparedSpellIds: details.knownSpellIds,
      inventory: details.inventory,
      currency: { cp: 0, sp: 0, ep: 0, gp: details.startingGp, pp: 0 },
      activeConditions: [],
      exhaustionLevel: 0,
      personalityTraits: '',
      ideals: '',
      bonds: '',
      flaws: '',
      age: '',
      height: '',
      weight: '',
      eyes: '',
      skin: '',
      hair: '',
      allies: '',
      backstory: '',
      treasureNotes: '',
      professions: details.professions,
      customResistances: {},
      customTraits: [],
      customAttacks: [],
      attackNotes: '',
      factionOrgName: identity.faction === 'horde' ? 'Horde Vanguard' : identity.faction === 'alliance' ? 'Alliance Vanguard' : 'Independent',
      activeCompanionIds: [],
      additionalFeaturesNotes: '',
      manualOverrides: {},
      levelHistory: [],
      updatedAt: new Date().toISOString(),
    };
  }, [
    identity,
    classDef,
    classState,
    details,
    abilityMethod,
    baseAbilities,
    previewRacialBonuses,
    raceDef,
    subraceDef,
    tashaMap,
    computedRacialChoices,
    activeThemeId,
    activeThemeMode,
  ]);

  if (!open) return null;

  const handleFinish = async () => {
    await createFullCharacter(draftCharacter);
    setStep(0);
    onClose();
  };

  const preview = (() => {
    try {
      return computeCharacterStats(draftCharacter);
    } catch {
      return null;
    }
  })();
  const specName = classDef.specializations.find((sp) => sp.id === classState.specializationId)?.name;
  const lineage = heritageDef?.name ?? subraceDef?.name ?? raceDef?.name ?? identity.raceId;
  const subtitle = step === 0 ? `${lineage} · choose a class` : [lineage, classDef.name, specName].filter(Boolean).join(' · ');
  const raceTraits = [...(raceDef?.traits ?? []), ...((heritageDef?.traits ?? subraceDef?.traits) ?? [])];
  const abilityTotals = ABILITIES.map((a) => `${a.toUpperCase()} ${baseAbilities[a] + (previewRacialBonuses[a] ?? 0)}`).join(' · ');

  const aside = (
    <>
      <HeroPreviewCard
        name={draftCharacter.name}
        subtitle={subtitle}
        faction={identity.faction}
        levelBadge={`LV ${draftCharacter.classes[0]?.level ?? 1}`}
        stats={[
          { label: 'HP', value: step === 0 ? '—' : preview ? preview.maxHp : '—' },
          { label: 'AC', value: step < 3 ? '—' : preview ? preview.armorClass : '—' },
          { label: 'XP', value: '0%' },
        ]}
        footer="Not saved yet"
      />
      {step === 0 && raceTraits.length > 0 && (
        <WizardInfoPanel title={`${lineage} traits`}>
          <ul className="list-disc space-y-1 pl-4">
            {raceTraits.slice(0, 6).map((t) => (
              <li key={t.id}>{t.name}</li>
            ))}
          </ul>
        </WizardInfoPanel>
      )}
      {step === 1 && (
        <WizardInfoPanel title={[classDef.name, specName].filter(Boolean).join(' · ')}>
          <dl className="grid grid-cols-[96px_1fr] gap-x-3 gap-y-1.5">
            <dt>Hit die</dt>
            <dd className="text-text">d{classDef.hitDie}</dd>
            <dt>Saves</dt>
            <dd className="text-text">{classDef.savingThrows.map((a) => a.toUpperCase()).join(', ')}</dd>
            <dt>Armor</dt>
            <dd className="text-text">{classDef.armorProficiencies.join(', ') || 'None'}</dd>
            <dt>Primary</dt>
            <dd className="text-text">{classDef.primaryAbilities.map((a) => a.toUpperCase()).join(', ')}</dd>
          </dl>
        </WizardInfoPanel>
      )}
      {step === 2 && preview && (
        <WizardInfoPanel title="At level 1">
          <div className="grid grid-cols-2 gap-2">
            {[
              ['Max HP', preview.maxHp],
              ['Armor class', preview.armorClass],
              ['Initiative', formatSigned(preview.initiative)],
              ['Spell save DC', preview.spellcasting.spellSaveDc ?? '—'],
              ['Passive Perception', preview.passivePerception],
              ['Carry capacity', `${preview.abilities.str * 15} lb`],
            ].map(([label, value]) => (
              <div key={label} className="rounded-md bg-surface-2 px-2.5 py-1.5">
                <div className="text-[10px] text-text-muted">{label}</div>
                <div className="text-sm font-bold text-text">{value}</div>
              </div>
            ))}
          </div>
        </WizardInfoPanel>
      )}
      {step === 3 && <WizardInfoPanel title="Ability scores">{abilityTotals}</WizardInfoPanel>}
      {step === STEPS.length - 1 ? (
        <WizardThemePanel
          draft={draftCharacter}
          factionFrame={factionFrame}
          onChangeFactionFrame={(f) =>
            setFactionFrameOverride(f === getAutoFactionFrameForCharacter({ faction: identity.faction }) ? null : f)
          }
          selectedThemeId={activeThemeId}
          themeMode={activeThemeMode}
          onChangeTheme={(themeId, mode) => setThemeOverride(mode === 'auto' ? null : { themeId, mode })}
        />
      ) : (
        <p className="text-[11px] leading-relaxed text-text-muted">
          The nameplate takes on your race&apos;s colors. The faction sets the app theme.
        </p>
      )}
    </>
  );

  const close = () => {
    setStep(0);
    onClose();
  };

  return (
    <WizardFrame
      backLabel="Heroes"
      title="Forge a new hero"
      onClose={close}
      steps={STEPS}
      current={step}
      onSelectStep={setStep}
      scope={{ faction: factionFrame, theme: activeThemeId }}
      aside={aside}
      nextLabel={STEPS[step + 1]?.replace(/^\d+\.\s*/, '')}
      onBack={() => setStep((s) => Math.max(0, s - 1))}
      onNext={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
      finishLabel="Create hero"
      onFinish={() => void handleFinish()}
    >
          {step === 0 && (
            <WizardStepIdentity
              state={identity}
              onChange={(patch) => setIdentity((prev) => ({ ...prev, ...patch }))}
            />
          )}

          {step === 1 && (
            <WizardStepClass
              state={classState}
              startingLevel={identity.startingLevel}
              subraceId={identity.subraceId}
              specialHeritageId={identity.specialHeritageId}
              extendedContentEnabled={identity.extendedContentEnabled}
              onToggleExtended={(enabled) => setIdentity((prev) => ({ ...prev, extendedContentEnabled: enabled }))}
              onChange={(patch) => {
                const nextClassId = patch.classId ?? classState.classId;
                if (patch.classId && patch.classId !== classState.classId) {
                  const newCls = getClassById(patch.classId);
                  setDetails((d) => ({
                    ...d,
                    chosenClassSkills: newCls ? newCls.skillChoices.from.slice(0, newCls.skillChoices.count) : [],
                    inventory:
                      d.equipmentMode === 'starter_kit' ? buildStarterKitForClass(patch.classId!) : [],
                    startingGp:
                      d.equipmentMode === 'starter_kit' ? 15 : newCls?.startingWealthAverageGp ?? 100,
                    knownSpellIds: [],
                  }));
                }
                setClassState((prev) => ({ ...prev, ...patch, classId: nextClassId }));
              }}
            />
          )}

          {step === 2 && (
            <WizardStepAbilities
              method={abilityMethod}
              baseAbilities={baseAbilities}
              racialBonuses={previewRacialBonuses}
              primaryAbilities={classDef.primaryAbilities}
              className={classDef.name}
              onChangeMethod={setAbilityMethod}
              onChangeScores={setBaseAbilities}
            />
          )}

          {step === 3 && (
            <WizardStepDetails
              classId={classState.classId}
              extendedContentEnabled={identity.extendedContentEnabled}
              state={details}
              onChange={(patch) => setDetails((prev) => ({ ...prev, ...patch }))}
            />
          )}

          {step === 4 && (
            <WizardStepSummary draft={draftCharacter} />
          )}
    </WizardFrame>
  );
}
