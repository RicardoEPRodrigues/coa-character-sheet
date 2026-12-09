import { useState } from 'react';
import {
  ABILITIES,
  ABILITY_LABELS,
  SKILL_ABILITY_MAP,
  SKILL_LABELS,
  SKILLS,
  type AbilityKey,
  type CharacterState,
  type DerivedCharacterStats,
} from '../../types/index.js';
import { CLASSES_DATA, LANGUAGES_DATA } from '../../engine/index.js';
import {
  formatSigned,
  nextSkillProfLevel,
  rollD20WithState,
  skillProfLabel,
  type AdvState,
} from '../shared/sheetUtils.js';
import { OverridePopover } from './OverridePopover.js';
import { GrimoireSectionHeader } from './SheetOrnaments.js';

export function CoreLeftColumn({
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
  const handleD20Roll = (label: string, mod: number, advState: AdvState = 'normal', note?: string) => {
    const r = rollD20WithState(mod, advState);
    onRoll(label, note ? `${note} · ${r.detail}` : r.detail, r.total, r.advState, r.natFlag);
  };

  const setAbilityOverride = (ab: AbilityKey, v: number) =>
    onUpdate((prev) => ({
      ...prev,
      manualOverrides: { ...prev.manualOverrides, abilities: { ...prev.manualOverrides.abilities, [ab]: v } },
    }));
  const clearAbilityOverride = (ab: AbilityKey) =>
    onUpdate((prev) => {
      const nextAb = { ...prev.manualOverrides.abilities };
      delete nextAb[ab];
      return { ...prev, manualOverrides: { ...prev.manualOverrides, abilities: nextAb } };
    });

  return (
    <div className="sheet-col">
      {/* Abilities */}
      <section className="space-y-3.5">
        <GrimoireSectionHeader title="Abilities" />
        <div className="grid grid-cols-3 gap-3">
          {ABILITIES.map((ab) => {
            const score = derived.abilities[ab];
            const mod = derived.modifiers[ab];
            return (
              <div key={ab} className="group sheet-card relative flex flex-col items-center gap-1 px-2 pb-2.5 pt-3">
                <span className="tile-label">{ab}</span>
                <button
                  type="button"
                  onClick={() =>
                    handleD20Roll(
                      `${ABILITY_LABELS[ab]} Check`,
                      mod,
                      derived.rollModifiers.abilityCheckDisadvantage ? 'disadvantage' : 'normal'
                    )
                  }
                  title={`Roll ${ABILITY_LABELS[ab]} check (1d20 ${formatSigned(mod)})${derived.rollModifiers.abilityCheckDisadvantage ? ' [Disadvantage]' : ''}`}
                  className="text-[28px] font-bold leading-none text-text hover:text-accent-text"
                >
                  {formatSigned(mod)}
                </button>
                <input
                  type="number"
                  min={1}
                  max={30}
                  aria-label={`${ABILITY_LABELS[ab]} score`}
                  value={character.baseAbilities[ab]}
                  onChange={(e) => {
                    const val = Math.max(1, Math.min(30, Number(e.target.value) || 10));
                    onUpdate((prev) => ({ ...prev, baseAbilities: { ...prev.baseAbilities, [ab]: val } }));
                  }}
                  title={`Base: ${character.baseAbilities[ab]} · Effective: ${score}`}
                  className="stat-number-input bare-input w-12 rounded-full bg-surface-2 py-0.5 text-center text-xs font-semibold text-text-muted"
                />
                {score !== character.baseAbilities[ab] && (
                  <span className="sr-only">Effective score {score}</span>
                )}
                <div className="absolute right-1 top-1">
                  <OverridePopover
                    compact
                    label={ABILITY_LABELS[ab]}
                    computedValue={score}
                    overrideValue={character.manualOverrides.abilities?.[ab]}
                    onSetOverride={(v) => setAbilityOverride(ab, v)}
                    onClearOverride={() => clearAbilityOverride(ab)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Saving throws */}
      <section className="space-y-3">
        <GrimoireSectionHeader title="Saving Throws" />
        <div className="grid grid-flow-col grid-cols-2 grid-rows-3 gap-x-5 gap-y-1">
          {ABILITIES.map((ab: AbilityKey) => {
              const st = derived.savingThrows[ab];
              const autoFail = derived.rollModifiers.saveAutoFail.includes(ab);
              const saveDis = derived.rollModifiers.saveDisadvantage.includes(ab);
              const roll = () =>
                handleD20Roll(
                  `${ABILITY_LABELS[ab]} Save`,
                  st.bonus,
                  saveDis ? 'disadvantage' : 'normal',
                  autoFail ? 'AUTO-FAIL condition active' : undefined
                );
              return (
                <div key={ab} className="group flex items-center gap-2 py-0.5 text-[13px]">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => {
                        const has = prev.savingThrowProficiencies.includes(ab);
                        return {
                          ...prev,
                          savingThrowProficiencies: has
                            ? prev.savingThrowProficiencies.filter((x) => x !== ab)
                            : [...prev.savingThrowProficiencies, ab],
                        };
                      })
                    }
                    aria-label={`${ABILITY_LABELS[ab]} save proficiency`}
                    aria-pressed={st.proficient}
                    title={st.proficient ? 'Proficient (click to remove)' : 'Not proficient (click to add)'}
                    className={`prof-dot ${st.proficient ? 'prof-dot-on' : ''}`}
                  />
                  <button type="button" onClick={roll} className="min-w-0 flex-1 truncate text-left text-text hover:text-accent-text">
                    {ABILITY_LABELS[ab]}
                  </button>
                  <OverridePopover
                    compact
                    label={`${ABILITY_LABELS[ab]} Save`}
                    computedValue={st.bonus}
                    overrideValue={character.manualOverrides.savingThrows?.[ab]}
                    onSetOverride={(v) =>
                      onUpdate((prev) => ({
                        ...prev,
                        manualOverrides: {
                          ...prev.manualOverrides,
                          savingThrows: { ...prev.manualOverrides.savingThrows, [ab]: v },
                        },
                      }))
                    }
                    onClearOverride={() =>
                      onUpdate((prev) => {
                        const next = { ...prev.manualOverrides.savingThrows };
                        delete next[ab];
                        return { ...prev, manualOverrides: { ...prev.manualOverrides, savingThrows: next } };
                      })
                    }
                  />
                  <button type="button" onClick={roll} className="w-7 text-right font-bold text-text hover:text-accent-text">
                    {formatSigned(st.bonus)}
                  </button>
                </div>
              );
            })}
        </div>
      </section>

      {/* Skills */}
      <section className="space-y-3">
        <GrimoireSectionHeader title="Skills" />
        <div>
          {SKILLS.map((sk, idx) => {
            const info = derived.skills[sk];
            const linked = SKILL_ABILITY_MAP[sk].toUpperCase();
            const roll = () =>
              handleD20Roll(
                `${SKILL_LABELS[sk]} Check`,
                info.bonus,
                derived.rollModifiers.abilityCheckDisadvantage ? 'disadvantage' : 'normal'
              );
            return (
              <div
                key={sk}
                className={`group flex items-center gap-2 rounded-sm px-2 py-[3px] text-[13px] ${idx % 2 === 0 ? 'bg-surface' : ''}`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      skillProficiencies: {
                        ...prev.skillProficiencies,
                        [sk]: nextSkillProfLevel(prev.skillProficiencies[sk] ?? 0),
                      },
                    }))
                  }
                  aria-label={`${SKILL_LABELS[sk]} proficiency: ${skillProfLabel(info.proficiency)}`}
                  title={`${skillProfLabel(info.proficiency)} — click to cycle`}
                  className={`prof-dot ${
                    info.proficiency === 2
                      ? 'prof-dot-on prof-dot-expert'
                      : info.proficiency === 1
                        ? 'prof-dot-on'
                        : info.proficiency === 0.5
                          ? 'prof-dot-half'
                          : ''
                  }`}
                />
                <button type="button" onClick={roll} className="min-w-0 flex-1 truncate text-left text-text hover:text-accent-text">
                  {SKILL_LABELS[sk]}
                </button>
                <span className="text-[10px] tracking-wider text-text-muted">{linked}</span>
                <OverridePopover
                  compact
                  label={SKILL_LABELS[sk]}
                  computedValue={info.bonus}
                  overrideValue={character.manualOverrides.skills?.[sk]}
                  onSetOverride={(v) =>
                    onUpdate((prev) => ({
                      ...prev,
                      manualOverrides: { ...prev.manualOverrides, skills: { ...prev.manualOverrides.skills, [sk]: v } },
                    }))
                  }
                  onClearOverride={() =>
                    onUpdate((prev) => {
                      const next = { ...prev.manualOverrides.skills };
                      delete next[sk];
                      return { ...prev, manualOverrides: { ...prev.manualOverrides, skills: next } };
                    })
                  }
                />
                <button type="button" onClick={roll} className="w-7 text-right font-bold text-text hover:text-accent-text">
                  {formatSigned(info.bonus)}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Passives */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="group flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2">
          <span className="text-[11px] leading-tight text-text-muted">Passive Perception</span>
          <span className="flex items-center gap-0.5">
            <OverridePopover
              compact
              label="Passive Perception"
              computedValue={derived.passivePerception}
              overrideValue={character.manualOverrides.passivePerception}
              onSetOverride={(v) =>
                onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, passivePerception: v } }))
              }
              onClearOverride={() =>
                onUpdate((prev) => {
                  const next = { ...prev.manualOverrides };
                  delete next.passivePerception;
                  return { ...prev, manualOverrides: next };
                })
              }
            />
            <span className="text-[15px] font-bold text-text">{derived.passivePerception}</span>
          </span>
        </div>
        <div
          className="flex items-center justify-between gap-2 rounded-md border border-border px-3 py-2"
          title={`Passive Investigation ${derived.passiveInvestigation}`}
        >
          <span className="text-[11px] leading-tight text-text-muted">Passive Insight</span>
          <span className="text-[15px] font-bold text-text">{derived.passiveInsight}</span>
        </div>
      </div>
    </div>
  );
}

/** Armor, weapon, tool and language proficiencies (Core page, middle column). */
export function ProficienciesSection({
  character,
  derived,
  onUpdate,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: (updater: (prev: CharacterState) => CharacterState) => void;
}) {
  const [langToAdd, setLangToAdd] = useState('');

  const armorProfs = [
    ...new Set(
      character.classes.flatMap((c) => CLASSES_DATA.find((x) => x.id === c.classId)?.armorProficiencies ?? [])
    ),
  ];
  const weaponProfs = [
    ...new Set(
      character.classes.flatMap((c) => CLASSES_DATA.find((x) => x.id === c.classId)?.weaponProficiencies ?? [])
    ),
  ];
  const toolProfs = [
    ...new Set([
      ...character.classes.flatMap((c) => CLASSES_DATA.find((x) => x.id === c.classId)?.toolProficiencies ?? []),
      ...(character.backgroundId === 'custom' ? character.customBackground?.toolProficiencies ?? [] : []),
      ...character.extraToolProficiencies,
    ]),
  ];

  const row = (label: string, value: React.ReactNode) => (
    <div className="grid grid-cols-[100px_1fr] gap-3 py-1 text-[13px]">
      <span className="text-text-muted">{label}</span>
      <span className="text-text">{value}</span>
    </div>
  );

  return (
    <section className="space-y-3">
      <GrimoireSectionHeader title="Proficiencies & Languages" />
      <div>
        {row('Armor', armorProfs.join(', ') || 'None')}
        {row('Weapons', weaponProfs.join(', ') || 'None')}
        {row('Tools', toolProfs.join(', ') || 'None')}
        {row(
          'Languages',
          <span className="flex flex-wrap items-center gap-x-1 gap-y-1">
            {derived.languages.map((lang, i) => {
              const isExtra = character.extraLanguages.includes(lang);
              return (
                <span key={lang} className="inline-flex items-center">
                  {lang}
                  {isExtra && (
                    <button
                      type="button"
                      aria-label={`Remove ${lang}`}
                      onClick={() =>
                        onUpdate((prev) => ({ ...prev, extraLanguages: prev.extraLanguages.filter((x) => x !== lang) }))
                      }
                      className="no-print ml-0.5 text-text-muted hover:text-danger"
                    >
                      ×
                    </button>
                  )}
                  {i < derived.languages.length - 1 ? ',' : ''}
                </span>
              );
            })}
            <select
              aria-label="Add language"
              value={langToAdd}
              onChange={(e) => {
                const chosen = e.target.value;
                setLangToAdd('');
                if (chosen && !derived.languages.includes(chosen)) {
                  onUpdate((prev) => ({ ...prev, extraLanguages: [...prev.extraLanguages, chosen] }));
                }
              }}
              className="no-print bare-input ml-1 max-w-28 px-1 text-xs text-accent-text"
            >
              <option value="">+ Add</option>
              {LANGUAGES_DATA.filter((l) => !derived.languages.includes(l.name)).map((l) => (
                <option key={l.id} value={l.name}>
                  {l.name}
                </option>
              ))}
            </select>
          </span>
        )}
      </div>
    </section>
  );
}
