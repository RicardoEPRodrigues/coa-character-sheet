import { Dices, Minus, Plus, Wand2 } from 'lucide-react';
import { ABILITIES, ABILITY_LABELS, type AbilityScoreMethod, type AbilityKey } from '../../types/index.js';
import {
  getAbilityModifier,
  getPointBuyCost,
  roll4d6DropLowest,
  STANDARD_ARRAY,
  validateStandardArray,
} from '../../engine/index.js';
import { formatSigned } from '../shared/sheetUtils.js';

export function WizardStepAbilities({
  method,
  baseAbilities,
  racialBonuses,
  primaryAbilities,
  className,
  onChangeMethod,
  onChangeScores,
}: {
  method: AbilityScoreMethod;
  baseAbilities: Record<AbilityKey, number>;
  racialBonuses: Partial<Record<AbilityKey, number>>;
  primaryAbilities: AbilityKey[];
  className?: string;
  onChangeMethod: (m: AbilityScoreMethod) => void;
  onChangeScores: (scores: Record<AbilityKey, number>) => void;
}) {
  const pbStatus = getPointBuyCost(baseAbilities);
  const stdValid = validateStandardArray(baseAbilities);

  const assignStandardPriority = () => {
    const ordered: AbilityKey[] = [
      ...primaryAbilities,
      'con',
      ...ABILITIES.filter((a) => !primaryAbilities.includes(a) && a !== 'con'),
    ].filter((v, i, arr) => arr.indexOf(v) === i) as AbilityKey[];
    const next = { ...baseAbilities };
    ordered.forEach((ab, idx) => {
      next[ab] = STANDARD_ARRAY[idx];
    });
    onChangeScores(next);
  };

  const adjustPointBuy = (ab: AbilityKey, delta: number) => {
    const val = Math.max(8, Math.min(15, baseAbilities[ab] + delta));
    const candidate = { ...baseAbilities, [ab]: val };
    if (delta > 0 && !getPointBuyCost(candidate).valid) return;
    onChangeScores(candidate);
  };

  const swapStandardValue = (ab: AbilityKey, newVal: number) => {
    const currentVal = baseAbilities[ab];
    if (currentVal === newVal) return;
    const otherAb = ABILITIES.find((k) => k !== ab && baseAbilities[k] === newVal);
    const next = { ...baseAbilities, [ab]: newVal };
    if (otherAb) next[otherAb] = currentVal;
    onChangeScores(next);
  };

  const pbUsed = 27 - pbStatus.remaining;
  const stepper = 'flex h-8 w-8 items-center justify-center text-text-muted hover:text-text disabled:cursor-not-allowed disabled:opacity-40';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="seg" role="group" aria-label="Ability score method">
          {[
            { id: 'standard_array' as const, label: 'Standard array' },
            { id: 'point_buy' as const, label: 'Point buy (27)' },
            { id: 'manual_roll' as const, label: 'Roll 4d6 / Manual' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={method === m.id}
              className="seg-item"
              onClick={() => {
                onChangeMethod(m.id);
                if (m.id === 'standard_array' && !validateStandardArray(baseAbilities)) {
                  assignStandardPriority();
                } else if (m.id === 'point_buy' && !getPointBuyCost(baseAbilities).valid) {
                  onChangeScores({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 });
                }
              }}
            >
              {m.label}
            </button>
          ))}
        </div>

        {method === 'manual_roll' ? (
          <button
            type="button"
            onClick={() => onChangeScores(roll4d6DropLowest())}
            className="topbar-btn border-accent text-accent-text"
          >
            <Dices className="h-3.5 w-3.5" /> Roll 4d6 drop lowest
          </button>
        ) : (
          <button type="button" onClick={assignStandardPriority} className="topbar-btn">
            <Wand2 className="h-3.5 w-3.5" /> Auto-assign for {className ?? 'class'}
          </button>
        )}
      </div>

      {method === 'point_buy' && (
        <div className="flex items-center gap-4 rounded-md border border-border bg-surface px-4 py-3">
          <span className="text-[13px] text-text-muted">Points remaining</span>
          <span className={`text-xl font-bold ${pbStatus.valid ? 'text-text' : 'text-danger'}`}>
            {pbStatus.remaining} / 27
          </span>
          <span className="h-2 flex-1 overflow-hidden rounded-full bg-surface-2">
            <span
              className={`block h-full rounded-full ${pbStatus.valid ? 'bg-accent' : 'bg-danger'}`}
              style={{ width: `${Math.max(0, Math.min(100, (pbUsed / 27) * 100))}%` }}
            />
          </span>
        </div>
      )}
      {method === 'standard_array' && (
        <div
          className={`rounded-md border bg-surface px-4 py-3 text-[13px] ${
            stdValid ? 'border-border text-text-muted' : 'border-danger text-danger'
          }`}
        >
          Assign each of {STANDARD_ARRAY.join(', ')} once. Picking a value already in use swaps the two.
        </div>
      )}

      <div className="overflow-hidden rounded-md border border-border">
        <table className="w-full text-[13px]">
          <thead className="bg-surface-2">
            <tr className="text-left">
              <th className="tile-label px-4 py-2.5 font-normal">Ability</th>
              <th className="tile-label w-[170px] px-3 py-2.5 font-normal">Base</th>
              <th className="tile-label w-[90px] px-3 py-2.5 font-normal">Racial</th>
              <th className="tile-label w-[70px] px-3 py-2.5 font-normal">Total</th>
              <th className="tile-label w-[70px] px-3 py-2.5 font-normal">Mod</th>
            </tr>
          </thead>
          <tbody>
            {ABILITIES.map((ab) => {
              const base = baseAbilities[ab];
              const racial = racialBonuses[ab] ?? 0;
              const total = base + racial;
              const mod = getAbilityModifier(total);
              const isPrimary = primaryAbilities.includes(ab);
              return (
                <tr key={ab} className="border-t border-border bg-surface">
                  <td className="px-4 py-2">
                    <span className="flex items-center gap-3">
                      <span className="w-9 font-display text-xs font-bold tracking-[0.12em] text-accent-text">
                        {ab.toUpperCase()}
                      </span>
                      <span className="font-medium text-text">{ABILITY_LABELS[ab]}</span>
                      {isPrimary && (
                        <span className="rounded border border-accent px-1.5 py-px font-display text-[9px] font-bold uppercase tracking-[0.12em] text-accent-text">
                          Primary
                        </span>
                      )}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    {method === 'standard_array' ? (
                      <select
                        value={base}
                        aria-label={`${ABILITY_LABELS[ab]} base`}
                        onChange={(e) => swapStandardValue(ab, Number(e.target.value))}
                        className="wow-input h-8 w-[150px] font-semibold"
                      >
                        {STANDARD_ARRAY.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <span className="flex h-8 w-[150px] items-center overflow-hidden rounded-md border border-border-strong bg-surface-2">
                        <button
                          type="button"
                          aria-label={`Decrease ${ABILITY_LABELS[ab]}`}
                          onClick={() =>
                            method === 'point_buy'
                              ? adjustPointBuy(ab, -1)
                              : onChangeScores({ ...baseAbilities, [ab]: Math.max(3, base - 1) })
                          }
                          disabled={method === 'point_buy' ? base <= 8 : base <= 3}
                          className={stepper}
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        {method === 'point_buy' ? (
                          <span className="flex h-full flex-1 items-center justify-center border-x border-border-strong bg-surface font-semibold text-text">
                            {base}
                          </span>
                        ) : (
                          <input
                            type="number"
                            min={3}
                            max={20}
                            value={base}
                            aria-label={`${ABILITY_LABELS[ab]} base`}
                            onChange={(e) =>
                              onChangeScores({
                                ...baseAbilities,
                                [ab]: Math.max(3, Math.min(20, Number(e.target.value) || 10)),
                              })
                            }
                            className="bare-input h-full w-0 flex-1 border-x border-border-strong bg-surface text-center font-semibold"
                          />
                        )}
                        <button
                          type="button"
                          aria-label={`Increase ${ABILITY_LABELS[ab]}`}
                          onClick={() =>
                            method === 'point_buy'
                              ? adjustPointBuy(ab, 1)
                              : onChangeScores({ ...baseAbilities, [ab]: Math.min(20, base + 1) })
                          }
                          disabled={method === 'point_buy' ? base >= 15 : base >= 20}
                          className={stepper}
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2">
                    {racial !== 0 ? (
                      <span className="rounded-full border border-accent bg-accent-soft px-2 py-0.5 text-[11px] font-bold text-accent-text">
                        {formatSigned(racial)}
                      </span>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-base font-semibold text-text">{total}</td>
                  <td className="px-3 py-2 text-base font-bold text-accent-text">{formatSigned(mod)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
