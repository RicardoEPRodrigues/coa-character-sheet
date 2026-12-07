import { Plus, Trash2 } from 'lucide-react';
import {
  ABILITIES,
  SKILL_LABELS,
  SKILLS,
  type CustomModifier,
  type ModifierActivation,
  type ModifierMode,
  type ModifierTarget,
} from '../../types/index.js';

const TARGET_GROUPS: { group: string; options: { value: ModifierTarget; label: string }[] }[] = [
  {
    group: 'Combat & Core',
    options: [
      { value: 'ac', label: 'Armor Class (AC)' },
      { value: 'maxHp', label: 'Max HP' },
      { value: 'speed', label: 'Walk Speed (ft.)' },
      { value: 'initiative', label: 'Initiative' },
      { value: 'proficiencyBonus', label: 'Proficiency Bonus' },
      { value: 'attackBonus', label: 'Weapon Attack Bonus' },
      { value: 'damageBonus', label: 'Weapon Damage Bonus' },
      { value: 'extraDamageDice', label: 'Extra Damage Dice (e.g. 1d6 Fire)' },
      { value: 'spellSaveDc', label: 'Spell Save DC' },
      { value: 'spellAttackBonus', label: 'Spell Attack Bonus' },
      { value: 'passivePerception', label: 'Passive Perception' },
    ],
  },
  {
    group: 'Damage Defenses & Notes',
    options: [
      { value: 'damageResistance', label: 'Damage Resistance' },
      { value: 'damageImmunity', label: 'Damage Immunity' },
      { value: 'damageVulnerability', label: 'Damage Vulnerability' },
      { value: 'customNote', label: 'Custom Mechanical Reminder' },
    ],
  },
  {
    group: 'Ability Scores',
    options: ABILITIES.map((ab) => ({
      value: `ability:${ab}` as ModifierTarget,
      label: `Ability: ${ab.toUpperCase()}`,
    })),
  },
  {
    group: 'Saving Throws',
    options: ABILITIES.map((ab) => ({
      value: `save:${ab}` as ModifierTarget,
      label: `Save: ${ab.toUpperCase()}`,
    })),
  },
  {
    group: 'Skills',
    options: SKILLS.map((sk) => ({
      value: `skill:${sk}` as ModifierTarget,
      label: `Skill: ${SKILL_LABELS[sk]}`,
    })),
  },
];

const MODE_OPTIONS: { value: ModifierMode; label: string }[] = [
  { value: 'add', label: 'Add (+/-)' },
  { value: 'set', label: 'Set Exact' },
  { value: 'min', label: 'Minimum Floor' },
  { value: 'advantage', label: 'Grant Advantage' },
  { value: 'disadvantage', label: 'Impose Disadvantage' },
  { value: 'grant', label: 'Grant / Tag' },
];

export function ModifierListBuilder({
  modifiers,
  defaultSourceLabel,
  showActiveWhen = true,
  onChange,
}: {
  modifiers: CustomModifier[];
  defaultSourceLabel: string;
  showActiveWhen?: boolean;
  onChange: (next: CustomModifier[]) => void;
}) {
  const addRow = () => {
    onChange([
      ...modifiers,
      {
        id: `mod_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        target: 'ac',
        mode: 'add',
        value: 1,
        activeWhen: 'equipped',
        sourceLabel: defaultSourceLabel || 'Custom Item',
      },
    ]);
  };

  return (
    <div className="space-y-2 rounded-lg border border-border-subtle bg-elevated p-2.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
          Mechanical Modifiers ({modifiers.length})
        </span>
        <button
          type="button"
          onClick={addRow}
          className="inline-flex items-center gap-1 rounded bg-accent px-2 py-0.5 text-[10px] font-bold text-on-accent hover:opacity-90"
        >
          <Plus className="h-3 w-3" /> Add Modifier
        </button>
      </div>

      {modifiers.length === 0 ? (
        <p className="text-[11px] italic text-ink-muted">
          No active stat modifiers yet. Add AC, stat boosts, Save/Skill bonuses, Resistances, or Extra Damage Dice.
        </p>
      ) : (
        <div className="space-y-1.5">
          {modifiers.map((mod) => {
            const isStringVal =
              mod.target === 'damageResistance' ||
              mod.target === 'damageImmunity' ||
              mod.target === 'damageVulnerability' ||
              mod.target === 'extraDamageDice' ||
              mod.target === 'customNote';

            return (
              <div
                key={mod.id}
                className="grid grid-cols-1 gap-1.5 rounded border border-border-subtle bg-surface p-2 text-xs sm:grid-cols-[1.4fr_1fr_0.9fr_0.9fr_auto]"
              >
                <select
                  value={mod.target}
                  onChange={(e) => {
                    const nextTarget = e.target.value as ModifierTarget;
                    const needsStr =
                      nextTarget === 'damageResistance' ||
                      nextTarget === 'damageImmunity' ||
                      nextTarget === 'damageVulnerability' ||
                      nextTarget === 'extraDamageDice' ||
                      nextTarget === 'customNote';
                    onChange(
                      modifiers.map((m) =>
                        m.id === mod.id
                          ? {
                              ...m,
                              target: nextTarget,
                              mode: needsStr ? 'grant' : m.mode === 'grant' ? 'add' : m.mode,
                              value: needsStr ? (typeof m.value === 'string' && m.value ? m.value : 'fire') : 1,
                            }
                          : m
                      )
                    );
                  }}
                  className="rounded border border-border-subtle bg-canvas px-1.5 py-1 text-[11px] font-semibold text-ink"
                >
                  {TARGET_GROUPS.map((grp) => (
                    <optgroup key={grp.group} label={grp.group}>
                      {grp.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>

                <select
                  value={mod.mode}
                  onChange={(e) =>
                    onChange(
                      modifiers.map((m) =>
                        m.id === mod.id ? { ...m, mode: e.target.value as ModifierMode } : m
                      )
                    )
                  }
                  className="rounded border border-border-subtle bg-canvas px-1.5 py-1 text-[11px] font-semibold text-ink"
                >
                  {MODE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>{opt.label}</option>
                  ))}
                </select>

                {mod.mode === 'advantage' || mod.mode === 'disadvantage' ? (
                  <div className="flex items-center justify-center rounded border border-border-subtle bg-inset px-2 text-[10px] font-bold uppercase text-ink-muted">
                    {mod.mode}
                  </div>
                ) : (
                  <input
                    type={isStringVal ? 'text' : 'number'}
                    value={mod.value}
                    onChange={(e) =>
                      onChange(
                        modifiers.map((m) =>
                          m.id === mod.id
                            ? {
                                ...m,
                                value: isStringVal ? e.target.value : Number(e.target.value) || 0,
                              }
                            : m
                        )
                      )
                    }
                    placeholder={isStringVal ? 'e.g. 1d6 Fire / Cold' : '1'}
                    className="rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px] font-bold text-ink"
                  />
                )}

                {showActiveWhen ? (
                  <select
                    value={mod.activeWhen}
                    onChange={(e) =>
                      onChange(
                        modifiers.map((m) =>
                          m.id === mod.id ? { ...m, activeWhen: e.target.value as ModifierActivation } : m
                        )
                      )
                    }
                    className="rounded border border-border-subtle bg-canvas px-1.5 py-1 text-[11px] text-ink"
                  >
                    <option value="always">Always</option>
                    <option value="equipped">When Equipped</option>
                    <option value="attuned">When Attuned</option>
                  </select>
                ) : (
                  <input
                    type="text"
                    value={mod.sourceLabel}
                    onChange={(e) =>
                      onChange(
                        modifiers.map((m) =>
                          m.id === mod.id ? { ...m, sourceLabel: e.target.value } : m
                        )
                      )
                    }
                    placeholder="Source"
                    className="rounded border border-border-subtle bg-canvas px-1.5 py-1 text-[11px] text-ink"
                  />
                )}

                <button
                  type="button"
                  onClick={() => onChange(modifiers.filter((m) => m.id !== mod.id))}
                  className="flex items-center justify-center rounded p-1 text-danger hover:bg-elevated"
                  title="Remove modifier"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
