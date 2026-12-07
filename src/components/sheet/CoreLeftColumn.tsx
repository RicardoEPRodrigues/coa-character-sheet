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
  const [langToAdd, setLangToAdd] = useState(LANGUAGES_DATA[0]?.name ?? 'Common');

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

  const handleD20Roll = (label: string, mod: number, advState: AdvState = 'normal', note?: string) => {
    const r = rollD20WithState(mod, advState);
    onRoll(label, note ? `${note} · ${r.detail}` : r.detail, r.total, r.advState, r.natFlag);
  };

  return (
    <div className="space-y-3.5">
      {/* Abilities Rail + Inspiration/PB/Saves/Skills */}
      <div className="grid grid-cols-[96px_1fr] gap-3">
        {/* Vertical Ability Score Rail */}
        <div className="flex flex-col gap-2.5">
          {ABILITIES.map((ab) => {
            const score = derived.abilities[ab];
            const mod = derived.modifiers[ab];
            const overriddenVal = character.manualOverrides.abilities?.[ab];

            return (
              <div
                key={ab}
                className="sheet-card ability-card-frame relative flex flex-col items-center justify-between gap-1.5 rounded-xl px-2.5 py-3"
              >
                <div className="flex w-full items-center justify-center">
                  <span className="font-sheet-serif text-xs font-bold uppercase tracking-wider text-ink">
                    {ab.toUpperCase()}
                  </span>
                </div>
                <div className="absolute right-2 top-2">
                  <OverridePopover
                    compact
                    label={ABILITY_LABELS[ab]}
                    computedValue={score}
                    overrideValue={overriddenVal}
                    onSetOverride={(v) =>
                      onUpdate((prev) => ({
                        ...prev,
                        manualOverrides: {
                          ...prev.manualOverrides,
                          abilities: { ...prev.manualOverrides.abilities, [ab]: v },
                        },
                      }))
                    }
                    onClearOverride={() =>
                      onUpdate((prev) => {
                        const nextAb = { ...prev.manualOverrides.abilities };
                        delete nextAb[ab];
                        return { ...prev, manualOverrides: { ...prev.manualOverrides, abilities: nextAb } };
                      })
                    }
                  />
                </div>

                <div className="ability-mod-medallion grid h-13 w-13 place-items-center rounded-full">
                  <button
                    type="button"
                    onClick={() =>
                      handleD20Roll(
                        `${ABILITY_LABELS[ab]} Check`,
                        mod,
                        derived.rollModifiers.abilityCheckDisadvantage ? 'disadvantage' : 'normal'
                      )
                    }
                    title={`Click to roll ${ABILITY_LABELS[ab]} check (1d20 ${formatSigned(mod)})${derived.rollModifiers.abilityCheckDisadvantage ? ' [Disadvantage]' : ''}`}
                    className="font-sheet-serif flex h-full w-full items-center justify-center text-[26px] font-bold leading-none text-ink hover:text-accent"
                  >
                    {formatSigned(mod)}
                  </button>
                </div>

                {/* Bottom Score Pill */}
                <div className="grid h-7 w-16 place-items-center rounded-full border-[1.5px] border-ornament bg-canvas shadow-xs">
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={character.baseAbilities[ab]}
                    onChange={(e) => {
                      const val = Math.max(1, Math.min(30, Number(e.target.value) || 10));
                      onUpdate((prev) => ({
                        ...prev,
                        baseAbilities: { ...prev.baseAbilities, [ab]: val },
                      }));
                    }}
                    title={`Base: ${character.baseAbilities[ab]} · Effective: ${score}`}
                    className="stat-number-input w-full bg-transparent p-0 text-center text-sm font-bold leading-none text-ink focus:outline-none"
                  />
                </div>
              </div>
            );
          })}
        </div>

        {/* Right Stack: Inspiration, PB, Saves, Skills */}
        <div className="space-y-3">
          {/* Inspiration */}
          <div className="sheet-card flex items-center justify-between rounded-lg px-3 py-2">
            <button
              type="button"
              onClick={() => onUpdate((prev) => ({ ...prev, inspiration: !prev.inspiration }))}
              className={`flex h-6 w-6 items-center justify-center rounded-full border-[1.5px] text-xs font-bold transition ${
                character.inspiration
                  ? 'border-ornament bg-jewel-ink text-on-accent ring-2 ring-jewel'
                  : 'border-border-strong bg-canvas text-transparent'
              }`}
            >
              ★
            </button>
            <span className="font-sheet-serif text-[13px] font-bold uppercase tracking-wider text-ink">
              INSPIRATION
            </span>
          </div>

          {/* Proficiency Bonus */}
          <div className="sheet-card flex items-center justify-between rounded-lg px-3 py-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-ornament bg-canvas text-sm font-bold text-ink">
              +{derived.proficiencyBonus}
            </span>
            <div className="flex items-center gap-1.5">
              <span className="font-sheet-serif text-[13px] font-bold uppercase tracking-wider text-ink">
                PROFICIENCY
              </span>
              <OverridePopover
                compact
                label="Proficiency Bonus"
                computedValue={derived.proficiencyBonus}
                overrideValue={character.manualOverrides.proficiencyBonus}
                onSetOverride={(v) =>
                  onUpdate((prev) => ({
                    ...prev,
                    manualOverrides: { ...prev.manualOverrides, proficiencyBonus: v },
                  }))
                }
                onClearOverride={() =>
                  onUpdate((prev) => {
                    const next = { ...prev.manualOverrides };
                    delete next.proficiencyBonus;
                    return { ...prev, manualOverrides: next };
                  })
                }
              />
            </div>
          </div>

          {/* Saving Throws */}
          <div className="sheet-card rounded-lg px-3.5 py-3">
            <GrimoireSectionHeader title="SAVING THROWS" icon="shield" className="mb-2" />
            <div className="space-y-1.5">
              {ABILITIES.map((ab: AbilityKey) => {
                const st = derived.savingThrows[ab];
                const autoFail = derived.rollModifiers.saveAutoFail.includes(ab);
                const saveDis = derived.rollModifiers.saveDisadvantage.includes(ab);
                const saveAdv: AdvState = saveDis ? 'disadvantage' : 'normal';
                return (
                  <div key={ab} className="flex items-center justify-between text-sm leading-snug">
                    <div className="flex items-center gap-2">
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
                        title={st.proficient ? 'Proficient in Save' : 'Toggle Save Proficiency'}
                        className={`h-3.5 w-3.5 rounded-full border border-border-strong ${
                          st.proficient ? 'bg-accent' : 'bg-canvas'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleD20Roll(
                            `${ABILITY_LABELS[ab]} Save`,
                            st.bonus,
                            saveAdv,
                            autoFail ? 'AUTO-FAIL condition active' : undefined
                          )
                        }
                        className="w-7 text-left font-bold text-ink hover:text-accent"
                      >
                        {formatSigned(st.bonus)}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleD20Roll(
                            `${ABILITY_LABELS[ab]} Save`,
                            st.bonus,
                            saveAdv,
                            autoFail ? 'AUTO-FAIL condition active' : undefined
                          )
                        }
                        className="text-ink-secondary hover:text-ink"
                      >
                        {ABILITY_LABELS[ab]}
                      </button>
                    </div>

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
                  </div>
                );
              })}
            </div>
          </div>

          {/* Skills */}
          <div className="sheet-card rounded-lg px-3.5 py-3">
            <GrimoireSectionHeader title="SKILLS" icon="skills" className="mb-2" />
            <div className="space-y-1.5">
              {SKILLS.map((sk) => {
                const info = derived.skills[sk];
                const linked = SKILL_ABILITY_MAP[sk].toUpperCase();
                return (
                  <div key={sk} className="flex items-center justify-between text-sm leading-snug">
                    <div className="flex min-w-0 items-center gap-1.5">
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
                        title={`${skillProfLabel(info.proficiency)} — click to cycle`}
                        className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full border border-border-strong ${
                          info.proficiency === 2
                            ? 'bg-accent ring-1 ring-accent-secondary'
                            : info.proficiency === 1
                              ? 'bg-accent'
                              : info.proficiency === 0.5
                                ? 'bg-accent-soft'
                                : 'bg-canvas'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          handleD20Roll(
                            `${SKILL_LABELS[sk]} Check`,
                            info.bonus,
                            derived.rollModifiers.abilityCheckDisadvantage ? 'disadvantage' : 'normal'
                          )
                        }
                        className="w-7 shrink-0 text-left font-bold text-ink hover:text-accent"
                      >
                        {formatSigned(info.bonus)}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleD20Roll(
                            `${SKILL_LABELS[sk]} Check`,
                            info.bonus,
                            derived.rollModifiers.abilityCheckDisadvantage ? 'disadvantage' : 'normal'
                          )
                        }
                        className="truncate text-ink-secondary hover:text-ink"
                      >
                        {SKILL_LABELS[sk]}
                      </button>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      <span className="text-xs font-medium text-ink-muted">({linked})</span>
                      <OverridePopover
                        compact
                        label={SKILL_LABELS[sk]}
                        computedValue={info.bonus}
                        overrideValue={character.manualOverrides.skills?.[sk]}
                        onSetOverride={(v) =>
                          onUpdate((prev) => ({
                            ...prev,
                            manualOverrides: {
                              ...prev.manualOverrides,
                              skills: { ...prev.manualOverrides.skills, [sk]: v },
                            },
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
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Passive Wisdom (Perception) */}
      <div className="sheet-card flex items-center justify-between rounded-lg px-3.5 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-[1.5px] border-ornament bg-canvas text-base font-bold text-ink">
            {derived.passivePerception}
          </span>
          <div>
            <div className="font-sheet-serif text-[13px] font-bold uppercase tracking-wider text-ink">
              PASSIVE WISDOM (PERCEPTION)
            </div>
            <div className="text-xs text-ink-muted">
              Passive Investigation {derived.passiveInvestigation} · Passive Insight {derived.passiveInsight}
            </div>
          </div>
        </div>
        <OverridePopover
          compact
          label="Passive Perception"
          computedValue={derived.passivePerception}
          overrideValue={character.manualOverrides.passivePerception}
          onSetOverride={(v) =>
            onUpdate((prev) => ({
              ...prev,
              manualOverrides: { ...prev.manualOverrides, passivePerception: v },
            }))
          }
          onClearOverride={() =>
            onUpdate((prev) => {
              const next = { ...prev.manualOverrides };
              delete next.passivePerception;
              return { ...prev, manualOverrides: next };
            })
          }
        />
      </div>

      {/* Proficiencies & Languages */}
      <div className="sheet-card space-y-2.5 rounded-lg p-3.5 text-sm">
        <GrimoireSectionHeader title="PROFICIENCIES & LANGUAGES" icon="quill" />

        <div>
          <span className="font-bold text-ink">Armor &amp; Weapons: </span>
          <span className="text-ink-secondary">
            {[...armorProfs, ...weaponProfs].join(', ') || 'None'}
          </span>
        </div>

        <div>
          <span className="font-bold text-ink">Tools: </span>
          <span className="text-ink-secondary">{toolProfs.join(', ') || 'None'}</span>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="font-bold text-ink">Languages:</span>
            <select
              value={langToAdd}
              onChange={(e) => {
                const chosen = e.target.value;
                setLangToAdd(chosen);
                if (chosen && !derived.languages.includes(chosen)) {
                  onUpdate((prev) => ({
                    ...prev,
                    extraLanguages: [...prev.extraLanguages, chosen],
                  }));
                }
              }}
              className="no-print max-w-40 rounded border border-border-subtle bg-canvas px-2 py-1 text-sm text-ink"
            >
              <option value="">+ Add Language</option>
              {LANGUAGES_DATA.map((l) => (
                <option key={l.id} value={l.name}>{l.name}</option>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {derived.languages.map((lang) => {
              const isExtra = character.extraLanguages.includes(lang);
              return (
                <span key={lang} className="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-0.5 text-xs font-medium text-ink">
                  {lang}
                  {isExtra && (
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          extraLanguages: prev.extraLanguages.filter((x) => x !== lang),
                        }))
                      }
                      className="no-print text-danger hover:opacity-80"
                    >
                      ×
                    </button>
                  )}
                </span>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
