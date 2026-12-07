import { Dices, RefreshCw } from 'lucide-react';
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
  onChangeMethod,
  onChangeScores,
}: {
  method: AbilityScoreMethod;
  baseAbilities: Record<AbilityKey, number>;
  racialBonuses: Partial<Record<AbilityKey, number>>;
  primaryAbilities: AbilityKey[];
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-elevated p-3">
        <div className="flex items-center gap-1.5">
          {[
            { id: 'standard_array' as const, label: 'Standard Array (15,14,13,12,10,8)' },
            { id: 'point_buy' as const, label: 'Point Buy (27 pts)' },
            { id: 'manual_roll' as const, label: 'Roll 4d6 / Manual' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                onChangeMethod(m.id);
                if (m.id === 'standard_array' && !validateStandardArray(baseAbilities)) {
                  assignStandardPriority();
                } else if (m.id === 'point_buy' && !getPointBuyCost(baseAbilities).valid) {
                  onChangeScores({ str: 15, dex: 14, con: 13, int: 12, wis: 10, cha: 8 });
                }
              }}
              className={
                method === m.id
                  ? 'wow-btn-primary text-xs font-bold'
                  : 'wow-btn-secondary text-xs font-semibold'
              }
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          {method === 'standard_array' && (
            <button
              type="button"
              onClick={assignStandardPriority}
              className="wow-btn-secondary inline-flex items-center gap-1 text-xs font-semibold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Auto-Assign for Class</span>
            </button>
          )}
          {method === 'point_buy' && (
            <span className={`font-bold ${pbStatus.valid ? 'text-success' : 'text-danger'}`}>
              Remaining: {pbStatus.remaining} / 27 pts
            </span>
          )}
          {method === 'manual_roll' && (
            <button
              type="button"
              onClick={() => onChangeScores(roll4d6DropLowest())}
              className="wow-btn-primary inline-flex items-center gap-1 text-xs font-bold"
            >
              <Dices className="h-3.5 w-3.5" />
              <span>Roll 4d6 Drop Lowest</span>
            </button>
          )}
        </div>
      </div>

      {method === 'standard_array' && !stdValid && (
        <p className="text-xs font-semibold text-danger">
          Standard Array must contain exact values 15, 14, 13, 12, 10, 8.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {ABILITIES.map((ab) => {
          const base = baseAbilities[ab];
          const racial = racialBonuses[ab] ?? 0;
          const total = base + racial;
          const mod = getAbilityModifier(total);
          const isPrimary = primaryAbilities.includes(ab);

          return (
            <div
              key={ab}
              className={`sheet-card flex flex-col items-center rounded-lg p-3 ${
                isPrimary ? 'border-class-vibrant ring-1 ring-ornament' : ''
              }`}
            >
              <div className="font-sheet-serif text-xs font-bold uppercase text-ink">
                {ABILITY_LABELS[ab]}
              </div>
              {isPrimary && (
                <span className="mt-0.5 rounded border border-ornament bg-banner px-1.5 py-0.5 text-[10px] font-bold uppercase text-banner-ink">
                  Primary
                </span>
              )}

              <div className="my-2 font-sheet-serif text-2xl font-bold text-ink">
                {formatSigned(mod)}
              </div>
              <div className="mb-2 text-xs font-semibold text-ink-secondary">
                Total: <strong className="text-ink">{total}</strong>{' '}
                {racial > 0 && <span className="text-success">(+{racial})</span>}
              </div>

              {method === 'standard_array' ? (
                <select
                  value={base}
                  onChange={(e) => swapStandardValue(ab, Number(e.target.value))}
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-center text-xs font-bold text-ink"
                >
                  {STANDARD_ARRAY.map((v) => (
                    <option key={v} value={v}>Base {v}</option>
                  ))}
                </select>
              ) : method === 'point_buy' ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => adjustPointBuy(ab, -1)}
                    disabled={base <= 8}
                    className="h-6 w-6 rounded border border-border-strong bg-canvas text-xs font-bold text-ink disabled:cursor-not-allowed disabled:border-[var(--wow-btn-disabled-border)] disabled:bg-[var(--wow-btn-disabled-bg)] disabled:text-[var(--wow-btn-disabled-text)]"
                  >
                    -
                  </button>
                  <span className="w-6 text-center text-xs font-bold text-ink">{base}</span>
                  <button
                    type="button"
                    onClick={() => adjustPointBuy(ab, 1)}
                    disabled={base >= 15}
                    className="h-6 w-6 rounded border border-border-strong bg-canvas text-xs font-bold text-ink disabled:cursor-not-allowed disabled:border-[var(--wow-btn-disabled-border)] disabled:bg-[var(--wow-btn-disabled-bg)] disabled:text-[var(--wow-btn-disabled-text)]"
                  >
                    +
                  </button>
                </div>
              ) : (
                <input
                  type="number"
                  min={3}
                  max={20}
                  value={base}
                  onChange={(e) =>
                    onChangeScores({
                      ...baseAbilities,
                      [ab]: Math.max(3, Math.min(20, Number(e.target.value) || 10)),
                    })
                  }
                  className="w-16 rounded border border-border-subtle bg-canvas px-2 py-1 text-center text-xs font-bold text-ink"
                />
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
