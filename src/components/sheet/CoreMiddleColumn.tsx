import { useState } from 'react';
import { Dices, Eye, Heart, Minus, Moon, Sun } from 'lucide-react';
import type { CharacterState, DerivedCharacterStats, DieSize } from '../../types/index.js';
import {
  applyEndCombat,
  applyLongRest,
  applyShortRest,
  CONDITIONS_DATA,
  getClassById,
  ITEMS_DATA,
  lookupRuleEntry,
} from '../../engine/index.js';
import { useHomebrewStore } from '../../store/useHomebrewStore.js';
import {
  formatSigned,
  rarityTextClass,
  resolveAdvState,
  rollD20WithState,
  rollDamageString,
  rollDie,
  rollDiceExpression,
  WOW_DAMAGE_SCHOOLS,
  type AdvState,
} from '../shared/sheetUtils.js';
import { RuleTrigger } from '../compendium/RuleTooltip.js';
import { OverridePopover } from './OverridePopover.js';
import { GrimoireIcon, GrimoireSectionHeader, HeraldicAcShield, WowIconSlot } from './SheetOrnaments.js';
import { CustomConditionModal, CustomResourceModal } from '../homebrew/CustomPowerModals.js';
import { HeirloomCardModal } from '../homebrew/HeirloomCardModal.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { getClassCrestRelPath } from '../../themes/assetResolver.js';

export function CoreMiddleColumn({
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
  const [hpAmount, setHpAmount] = useState(5);
  const [hpPulse, setHpPulse] = useState<'damage' | 'heal' | null>(null);
  const [weaponToAdd, setWeaponToAdd] = useState(
    ITEMS_DATA.find((i) => i.category === 'weapon')?.id ?? 'longsword'
  );
  const [showCustomAtk, setShowCustomAtk] = useState(false);
  const [customAtkName, setCustomAtkName] = useState('');
  const [customAtkBonus, setCustomAtkBonus] = useState('+4');
  const [customAtkDmg, setCustomAtkDmg] = useState('1d8+2');
  const [customAtkType, setCustomAtkType] = useState('Fire');
  const [conditionsOpen, setConditionsOpen] = useState(false);
  const [customResOpen, setCustomResOpen] = useState(false);
  const [customCondOpen, setCustomCondOpen] = useState(false);
  const [viewHeirloomId, setViewHeirloomId] = useState<string | null>(null);

  const upsertHomebrewCondition = useHomebrewStore((s) => s.upsertCondition);
  const primaryClass = getClassById(character.classes[0]?.classId ?? 'warrior');

  const triggerPulse = (kind: 'damage' | 'heal') => {
    setHpPulse(kind);
    setTimeout(() => setHpPulse(null), 580);
  };

  // Hit Dice calculation
  const hdEntries = (Object.entries(derived.hitDiceMax) as [DieSize, number][]).filter(
    ([, max]) => max > 0
  );
  const primaryHd = hdEntries[0]?.[0] ?? 'd10';
  const totalHdMax = hdEntries.reduce((s, [, m]) => s + m, 0);
  const totalHdUsed = hdEntries.reduce((s, [d]) => s + (character.hitDiceUsed[d] ?? 0), 0);
  const remainingHd = Math.max(0, totalHdMax - totalHdUsed);

  const hpPct = Math.max(0, Math.min(100, Math.round((character.currentHp / Math.max(1, derived.maxHp)) * 100)));

  const handleDamage = () => {
    const amt = Math.max(0, hpAmount);
    if (amt === 0) return;
    triggerPulse('damage');
    onUpdate((prev) => {
      const absorb = Math.min(prev.tempHp, amt);
      const rem = amt - absorb;
      return {
        ...prev,
        tempHp: prev.tempHp - absorb,
        currentHp: Math.max(0, prev.currentHp - rem),
      };
    });
  };

  const handleHeal = () => {
    const amt = Math.max(0, hpAmount);
    if (amt === 0) return;
    triggerPulse('heal');
    onUpdate((prev) => ({
      ...prev,
      currentHp: Math.min(derived.maxHp, prev.currentHp + amt),
    }));
  };

  const handleSpendHitDie = () => {
    const availEntry = hdEntries.find(([die, max]) => (character.hitDiceUsed[die] ?? 0) < max);
    if (!availEntry) return;
    const [die] = availEntry;
    const sides = Number(die.slice(1));
    const rolled = rollDie(sides);
    const healed = Math.max(1, rolled + derived.modifiers.con);
    triggerPulse('heal');
    onRoll(`Hit Die (${die})`, `[${rolled}] ${formatSigned(derived.modifiers.con)} CON = ${healed} HP`, healed);
    onUpdate((prev) => applyShortRest(prev, [], { [die]: 1 }, healed, derived.maxHp));
  };

  const weaponItems = ITEMS_DATA.filter((i) => i.category === 'weapon');
  const activeConditionsSet = new Set(character.activeConditions);
  const hasCombatClearPool = derived.resourcePools.some((p) => p.clearsOutOfCombat);
  const customPoolIds = new Set((character.customResources ?? []).map((r) => r.id));

  const formatBreakdownTitle = (key: string, fallback: string): string => {
    const list = derived.modifierBreakdowns[key];
    if (!list || list.length === 0) return fallback;
    return `${fallback}\nModifiers: ${list.map((m) => `${m.mode} ${m.value} (${m.sourceLabel})`).join(', ')}`;
  };

  return (
    <div className="space-y-3.5">
      {/* Row 1: Heraldic Armor Class Shield, Initiative & Speed */}
      <div className="grid grid-cols-3 items-stretch gap-3">
        <HeraldicAcShield
          title={formatBreakdownTitle('ac', derived.acFormulaUsed)}
          topRight={
            <OverridePopover
              compact
              label="Armor Class"
              computedValue={derived.armorClass}
              overrideValue={character.manualOverrides.ac}
              onSetOverride={(v) =>
                onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, ac: v } }))
              }
              onClearOverride={() =>
                onUpdate((prev) => {
                  const next = { ...prev.manualOverrides };
                  delete next.ac;
                  return { ...prev, manualOverrides: next };
                })
              }
            />
          }
        >
          <div className="font-sheet-serif text-[32px] font-bold leading-none text-ink">
            {derived.armorClass}
          </div>
          <div className="mt-1 font-sheet-serif text-xs font-bold uppercase tracking-wider text-ink">
            ARMOR CLASS
          </div>
          <div className="mt-0.5 max-w-[88%] truncate text-xs text-ink-muted">
            {derived.acFormulaUsed}
          </div>
        </HeraldicAcShield>

        <div
          className="sheet-card ability-card-frame flex min-h-[132px] flex-col items-center justify-between rounded-xl px-3.5 py-3.5 text-center"
          title={formatBreakdownTitle('initiative', `DEX ${formatSigned(derived.modifiers.dex)}`)}
        >
          <div className="absolute right-2 top-2">
            <OverridePopover
              compact
              label="Initiative"
              computedValue={derived.initiative}
              overrideValue={character.manualOverrides.initiative}
              onSetOverride={(v) =>
                onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, initiative: v } }))
              }
              onClearOverride={() =>
                onUpdate((prev) => {
                  const next = { ...prev.manualOverrides };
                  delete next.initiative;
                  return { ...prev, manualOverrides: next };
                })
              }
            />
          </div>
          <GrimoireIcon kind="lightning" className="h-4 w-4 text-accent" />
          <button
            type="button"
            onClick={() => {
              const r = rollD20WithState(
                derived.initiative,
                derived.rollModifiers.abilityCheckDisadvantage ? 'disadvantage' : 'normal'
              );
              onRoll('Initiative Roll', r.detail, r.total, r.advState, r.natFlag);
            }}
            title="Click to roll Initiative"
            className="font-sheet-serif text-[32px] font-bold leading-none text-ink hover:text-accent"
          >
            {formatSigned(derived.initiative)}
          </button>
          <div>
            <div className="font-sheet-serif text-xs font-bold uppercase tracking-wider text-ink">
              INITIATIVE
            </div>
            <div className="mt-0.5 text-xs text-ink-muted">DEX {formatSigned(derived.modifiers.dex)}</div>
          </div>
        </div>

        <div
          className="sheet-card ability-card-frame flex min-h-[132px] flex-col items-center justify-between rounded-xl px-3.5 py-3.5 text-center"
          title={formatBreakdownTitle('speed', `Walk ${derived.speeds.walk} ft.`)}
        >
          <div className="absolute right-2 top-2">
            <OverridePopover
              compact
              label="Walk Speed"
              computedValue={derived.speeds.walk}
              overrideValue={character.manualOverrides.speedWalk}
              onSetOverride={(v) =>
                onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, speedWalk: v } }))
              }
              onClearOverride={() =>
                onUpdate((prev) => {
                  const next = { ...prev.manualOverrides };
                  delete next.speedWalk;
                  return { ...prev, manualOverrides: next };
                })
              }
            />
          </div>
          <GrimoireIcon kind="boot" className="h-4 w-4 text-accent" />
          <div className="font-sheet-serif text-[32px] font-bold leading-none text-ink">
            {derived.speeds.walk} <span className="text-sm font-semibold">FT</span>
          </div>
          <div className="max-w-full">
            <div className="font-sheet-serif text-xs font-bold uppercase tracking-wider text-ink">
              SPEED
            </div>
            <div className="mt-0.5 truncate text-xs text-ink-muted">
              {derived.speeds.climb > 0 ? `Climb ${derived.speeds.climb} ft` : derived.senses[0] ?? 'Normal Vision'}
            </div>
          </div>
        </div>
      </div>

      {/* HP & Vitality Card */}
      <div
        className={`sheet-card space-y-3 rounded-xl border-t-[3px] border-t-ornament p-4 transition ${
          hpPulse === 'damage' ? 'hp-pulse-damage' : hpPulse === 'heal' ? 'hp-pulse-heal' : ''
        }`}
      >
        <GrimoireSectionHeader
          title="HIT POINTS & VITALITY"
          icon="heart"
          align="split"
          variant="ribbon"
          rightSlot={
            <div className="no-print flex items-center gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => applyShortRest(prev, derived.resourcePools, {}, 0, derived.maxHp))
                }
                className="wow-btn-primary inline-flex items-center gap-1.5 rounded px-3 py-1 text-[13px] font-bold"
              >
                <Sun className="h-3.5 w-3.5 text-warning" /> Short Rest
              </button>
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => applyLongRest(prev, derived.resourcePools, derived.maxHp, derived.hitDiceMax))
                }
                className="wow-btn-primary inline-flex items-center gap-1.5 rounded px-3 py-1 text-[13px] font-bold"
              >
                <Moon className="h-3.5 w-3.5 text-current" /> Long Rest
              </button>
            </div>
          }
        />

        {/* Bold WoW Emerald Vitality Bar Centerpiece */}
        <div
          className="wow-bar-track relative flex h-12 w-full items-center justify-between overflow-hidden rounded-lg border-2 border-ornament/80 px-3"
          title={formatBreakdownTitle('maxHp', `Max HP ${derived.maxHp}`)}
        >
          <div
            className={`wow-bar-fill absolute inset-y-0 left-0 transition-all duration-300 ${derived.isBloodied ? 'bg-danger' : 'bg-hp'}`}
            style={{ width: `${hpPct}%` }}
          />
          {character.tempHp > 0 && (
            <div
              className="pointer-events-none absolute inset-y-0 right-0 bg-accent/45"
              style={{ width: `${Math.min(35, Math.round((character.tempHp / Math.max(1, derived.maxHp)) * 100))}%` }}
            />
          )}

          <div className="relative z-10 flex min-w-16 items-center gap-1.5">
            {derived.isBloodied && (
              <span className="rounded bg-danger px-2 py-0.5 text-xs font-bold uppercase text-on-accent shadow-xs">
                Bloodied
              </span>
            )}
          </div>

          <div className="font-sheet-serif wow-text-shadow relative z-10 rounded bg-[var(--wow-hp-bar-scrim)] px-3 py-0.5 text-xl font-bold tracking-wide text-[var(--wow-plaque-text)] sm:text-2xl">
            {character.currentHp} / {derived.maxHp}
            {character.tempHp > 0 && (
              <span className="ml-2 text-sm font-semibold text-warning">+{character.tempHp} Temp</span>
            )}
          </div>

          <div className="relative z-10 flex items-center gap-1.5">
            <span className="wow-text-shadow rounded bg-[var(--wow-hp-bar-scrim)] px-2 py-0.5 text-xs font-bold tabular-nums text-[var(--wow-plaque-text)]">
              {hpPct}%
            </span>
            <OverridePopover
              compact
              label="Max HP"
              computedValue={derived.maxHp}
              overrideValue={character.manualOverrides.maxHp}
              onSetOverride={(v) =>
                onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, maxHp: v } }))
              }
              onClearOverride={() =>
                onUpdate((prev) => {
                  const next = { ...prev.manualOverrides };
                  delete next.maxHp;
                  return { ...prev, manualOverrides: next };
                })
              }
            />
          </div>
        </div>

        {/* Clean Direct HP / Temp HP / Heal & Damage Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">HP</span>
              <input
                type="number"
                aria-label="Current HP"
                min={0}
                max={derived.maxHp * 2}
                value={character.currentHp}
                onChange={(e) =>
                  onUpdate((prev) => ({ ...prev, currentHp: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="wow-input w-20 rounded border border-border-subtle bg-canvas px-1.5 py-0.5 text-center font-sheet-serif text-lg font-bold text-ink focus:outline-none"
              />
            </label>

            <label className="flex items-center gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">Temp</span>
              <input
                type="number"
                aria-label="Temporary HP"
                min={0}
                value={character.tempHp}
                onChange={(e) =>
                  onUpdate((prev) => ({ ...prev, tempHp: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="wow-input w-18 rounded border border-border-subtle bg-canvas px-1.5 py-0.5 text-center font-sheet-serif text-lg font-bold text-ink focus:outline-none"
              />
            </label>
          </div>

          <div className="no-print flex items-center gap-1.5">
            <input
              type="number"
              aria-label="Damage or Heal Amount"
              min={1}
              value={hpAmount}
              onChange={(e) => setHpAmount(Math.max(0, Number(e.target.value) || 0))}
              className="wow-input w-16 rounded border border-border-subtle bg-canvas px-1.5 py-1 text-center text-sm font-bold text-ink"
              title="Damage / Heal amount"
            />
            <button
              type="button"
              onClick={handleHeal}
              title="Heal HP"
              className="wow-btn-secondary inline-flex items-center gap-1 rounded px-2.5 py-1 text-[13px] font-bold"
            >
              <Heart className="h-3.5 w-3.5 text-current" />
              <span>Heal</span>
            </button>
            <button
              type="button"
              onClick={handleDamage}
              title="Apply Damage (absorbs Temp HP first)"
              className="wow-btn-primary inline-flex items-center gap-1 rounded px-2.5 py-1 text-[13px] font-bold"
            >
              <Minus className="h-3.5 w-3.5 text-current" />
              <span>Damage</span>
            </button>
          </div>
        </div>

        <div className="wow-divider-strip grimoire-only w-full" aria-hidden="true" />
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm">
          <div className="flex items-center gap-2">
            <span className="font-bold text-ink">
              Hit Dice ({remainingHd}/{totalHdMax} {primaryHd})
            </span>
            <button
              type="button"
              disabled={remainingHd <= 0}
              onClick={handleSpendHitDie}
              className="no-print wow-btn-primary inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[13px] font-bold"
            >
              <Dices className="h-3.5 w-3.5 text-current" /> Spend &amp; Roll
            </button>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-ink-muted">Successes</span>
              {[1, 2, 3].map((n) => (
                <input
                  key={n}
                  type="checkbox"
                  checked={character.deathSaves.successes >= n}
                  onChange={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      deathSaves: {
                        ...prev.deathSaves,
                        successes: prev.deathSaves.successes === n ? n - 1 : n,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-success"
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-ink-muted">Failures</span>
              {[1, 2, 3].map((n) => (
                <input
                  key={n}
                  type="checkbox"
                  checked={character.deathSaves.failures >= n}
                  onChange={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      deathSaves: {
                        ...prev.deathSaves,
                        failures: prev.deathSaves.failures === n ? n - 1 : n,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-danger"
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Warcraft Damage Resistances & Immunities */}
      <div className="sheet-card space-y-2.5 rounded-xl p-3.5">
        <GrimoireSectionHeader title="WARCRAFT DAMAGE RESISTANCES & IMMUNITIES" icon="shield" />
        <div className="flex flex-wrap justify-center gap-1.5">
          {WOW_DAMAGE_SCHOOLS.map((school) => {
            const hasModImm =
              derived.immunities.includes(school.id) ||
              school.mapped5e.some((dt) => derived.immunities.includes(dt));
            const hasInnateRes =
              derived.resistances.includes(school.id) ||
              school.mapped5e.some((dt) => derived.resistances.includes(dt));
            const custom = character.customResistances?.[school.id];
            const isImmune = custom === 'immune' || hasModImm;
            const stateLabel = isImmune ? ' (I)' : custom === 'resistant' || hasInnateRes ? ' (R)' : '';
            const active = Boolean(custom || hasInnateRes || hasModImm);

            return (
              <button
                key={school.id}
                type="button"
                onClick={() =>
                  onUpdate((prev) => {
                    const next = { ...(prev.customResistances ?? {}) };
                    const cur = next[school.id];
                    if (!cur) next[school.id] = 'resistant';
                    else if (cur === 'resistant') next[school.id] = 'immune';
                    else delete next[school.id];
                    return { ...prev, customResistances: next };
                  })
                }
                title="Click to cycle: None -> Resistant -> Immune"
                className={`rounded border px-2.5 py-1 text-[13px] font-semibold transition ${
                  isImmune
                    ? 'border-border-strong bg-accent text-on-accent'
                    : active
                      ? 'border-border-strong bg-accent-soft text-accent'
                      : 'border-border-subtle bg-canvas text-ink-secondary hover:border-border-strong'
                }`}
              >
                {school.label}
                {stateLabel}
              </button>
            );
          })}
        </div>
        {derived.vulnerabilities.length > 0 && (
          <div className="text-center text-xs font-semibold text-danger">
            Vulnerable: {derived.vulnerabilities.join(', ')}
          </div>
        )}
      </div>

      {/* Conditions & Active Forms */}
      <div className="sheet-card space-y-2.5 rounded-xl p-3.5">
        <GrimoireSectionHeader
          title="CONDITIONS & ACTIVE FORMS"
          icon="alert"
          align="split"
          rightSlot={
            <div className="no-print flex items-center gap-1.5 text-[13px]">
              <label className="flex items-center gap-1 font-bold text-ink">
                <span>Exhaustion:</span>
                <input
                  type="number"
                  min={0}
                  max={6}
                  value={character.exhaustionLevel}
                  onChange={(e) =>
                    onUpdate((prev) => ({
                      ...prev,
                      exhaustionLevel: Math.max(0, Math.min(6, Number(e.target.value) || 0)),
                    }))
                  }
                  className="wow-input w-12 rounded border border-border-subtle bg-canvas px-1 py-0.5 text-center text-sm font-bold text-ink"
                />
              </label>
              <button
                type="button"
                onClick={() => setConditionsOpen((v) => !v)}
                className="wow-btn-secondary rounded border border-border-strong bg-elevated px-2.5 py-0.5 text-[13px] font-bold text-ink hover:bg-inset"
              >
                {conditionsOpen ? 'Hide' : 'Toggle'}
              </button>
              <button
                type="button"
                onClick={() => setCustomCondOpen(true)}
                className="wow-btn-secondary rounded border border-border-subtle bg-canvas px-2.5 py-0.5 text-[13px] font-bold text-ink-secondary hover:text-ink"
                title="Add Custom Condition / Buff"
              >
                + Custom
              </button>
            </div>
          }
        />

        {(character.activeConditions.length > 0 ||
          character.activeFormId ||
          character.exhaustionLevel > 0 ||
          derived.isBloodied ||
          (character.customConditions ?? []).length > 0) && (
          <div className="flex flex-wrap gap-1.5">
            {derived.isBloodied && (
              <RuleTrigger entry={lookupRuleEntry('condition', 'bloodied')}>
                <span className="inline-block rounded bg-danger px-2 py-0.5 text-xs font-bold text-on-accent">
                  Bloodied (≤50% HP)
                </span>
              </RuleTrigger>
            )}
            {character.activeFormId && (
              <RuleTrigger entry={lookupRuleEntry('condition', character.activeFormId)}>
                <span className="inline-flex items-center gap-1 rounded bg-accent px-2 py-0.5 text-xs font-bold text-on-accent">
                  <span>Form: {CONDITIONS_DATA.find((c) => c.id === character.activeFormId)?.name ?? character.activeFormId}</span>
                  <button
                    type="button"
                    onClick={() => onUpdate((prev) => ({ ...prev, activeFormId: undefined }))}
                    className="hover:opacity-80"
                    title="Deactivate form"
                  >
                    ×
                  </button>
                </span>
              </RuleTrigger>
            )}
            {character.activeConditions.map((cid) => (
              <RuleTrigger key={cid} entry={lookupRuleEntry('condition', cid)}>
                <span className="inline-flex items-center gap-1 rounded border border-warning bg-accent-soft px-2 py-0.5 text-xs font-bold text-warning">
                  <span>{CONDITIONS_DATA.find((c) => c.id === cid)?.name ?? cid}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdate((prev) => ({
                        ...prev,
                        activeConditions: prev.activeConditions.filter((x) => x !== cid),
                      }))
                    }
                    className="hover:opacity-80"
                    title="Remove condition"
                  >
                    ×
                  </button>
                </span>
              </RuleTrigger>
            ))}
            {(character.customConditions ?? []).map((cc) => (
              <span
                key={cc.id}
                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-xs font-bold ${
                  cc.active
                    ? 'border-border-strong bg-accent text-on-accent'
                    : 'border-border-subtle bg-canvas text-ink-muted line-through'
                }`}
              >
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      customConditions: (prev.customConditions ?? []).map((x) =>
                        x.id === cc.id ? { ...x, active: !x.active } : x
                      ),
                    }))
                  }
                >
                  {cc.name}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      customConditions: (prev.customConditions ?? []).filter((x) => x.id !== cc.id),
                    }))
                  }
                  className="hover:opacity-80"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}

        {conditionsOpen && (
          <div className="no-print max-h-48 space-y-2 overflow-y-auto rounded border border-border-subtle bg-canvas p-2.5">
            {[
              { title: 'Active Forms', cats: ['form'] },
              { title: 'Warcraft Diseases & Hazards', cats: ['unholy_disease', 'hazard'] },
              { title: 'Standard 5e Conditions', cats: ['standard_5e'] },
            ].map((grp) => (
              <div key={grp.title}>
                <div className="mb-1 text-xs font-bold uppercase text-ink-muted">{grp.title}</div>
                <div className="flex flex-wrap gap-1.5">
                  {CONDITIONS_DATA.filter((c) => grp.cats.includes(c.category)).map((cond) => {
                    const isForm = cond.category === 'form';
                    const active = isForm
                      ? character.activeFormId === cond.id
                      : activeConditionsSet.has(cond.id);
                    return (
                      <button
                        key={cond.id}
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => {
                            if (isForm) {
                              return {
                                ...prev,
                                activeFormId: prev.activeFormId === cond.id ? undefined : cond.id,
                              };
                            }
                            const exists = prev.activeConditions.includes(cond.id);
                            return {
                              ...prev,
                              activeConditions: exists
                                ? prev.activeConditions.filter((x) => x !== cond.id)
                                : [...prev.activeConditions, cond.id],
                            };
                          })
                        }
                        title={cond.description}
                        className={`rounded border px-2 py-0.5 text-[13px] font-semibold ${
                          active
                            ? 'border-border-strong bg-accent text-on-accent'
                            : 'border-border-subtle bg-surface text-ink-secondary hover:text-ink'
                        }`}
                      >
                        {cond.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}

        {derived.activeConditionReminders.length > 0 && (
          <ul className="space-y-0.5 border-t border-border-subtle pt-1.5 text-sm text-ink-secondary">
            {derived.activeConditionReminders.slice(0, 6).map((rem, idx) => (
              <li key={idx}>• {rem}</li>
            ))}
          </ul>
        )}
      </div>

      {/* Class & Custom Resources — Class Accent Layer */}
      <div className="sheet-card space-y-2.5 rounded-xl p-4">
        <GrimoireSectionHeader
          title={`${primaryClass?.name.toUpperCase()} RESOURCES & CLASS MECHANICS`}
          leadingNode={
            <CrestImage
              relPath={getClassCrestRelPath(primaryClass?.id ?? 'warrior')}
              fallbackKey={primaryClass?.id === 'evoker' ? 'evoker' : 'default'}
              alt={primaryClass?.name ?? 'Class'}
              className="h-5 w-5 shrink-0 object-contain"
            />
          }
          align="split"
          accent="class"
          variant="ribbon"
          rightSlot={
            <div className="no-print flex items-center gap-1.5">
              {hasCombatClearPool && (
                <button
                  type="button"
                  onClick={() => onUpdate((prev) => applyEndCombat(prev, derived.resourcePools))}
                  className="wow-btn-secondary rounded border border-border-strong bg-elevated px-2.5 py-0.5 text-[13px] font-bold text-ink hover:bg-inset"
                >
                  End Combat
                </button>
              )}
              <button
                type="button"
                onClick={() => setCustomResOpen(true)}
                className="wow-btn-secondary rounded border border-border-subtle bg-canvas px-2.5 py-0.5 text-[13px] font-bold text-ink-secondary hover:text-ink"
              >
                + Custom Pool
              </button>
            </div>
          }
        />

        {/* Hunter Hunting Tactics Toggle */}
        {character.classes.some((c) => c.classId === 'hunter') && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-bold text-ink-secondary">Hunting Tactics:</span>
            {[
              { id: 'lone_wolf', label: 'Lone Wolf' },
              { id: 'animal_companion', label: 'Animal Companion' },
            ].map((opt) => {
              const hunterEntry = character.classes.find((c) => c.classId === 'hunter');
              const current = hunterEntry?.selectedOptions?.hunting_tactics?.[0] ?? 'lone_wolf';
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onUpdate((prev) => ({
                      ...prev,
                      classes: prev.classes.map((c) =>
                        c.classId === 'hunter'
                          ? { ...c, selectedOptions: { ...c.selectedOptions, hunting_tactics: [opt.id] } }
                          : c
                      ),
                    }))
                  }
                  className={`rounded border px-2.5 py-0.5 text-[13px] font-bold ${
                    current === opt.id
                      ? 'border-border-strong bg-accent text-on-accent'
                      : 'border-border-subtle bg-canvas text-ink-secondary'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {derived.resourcePools.length === 0 ? (
          <p className="text-sm text-ink-muted">No active class resource pools at this level.</p>
        ) : (
          <div className="space-y-2">
            {derived.resourcePools.map((pool) => {
              const isCustom = customPoolIds.has(pool.id);
              const setPoolVal = (val: number) => {
                const clamped = Math.max(0, Math.min(pool.max, val));
                onUpdate((prev) =>
                  isCustom
                    ? {
                        ...prev,
                        customResources: (prev.customResources ?? []).map((r) =>
                          r.id === pool.id ? { ...r, current: clamped } : r
                        ),
                      }
                    : {
                        ...prev,
                        resourceCurrent: { ...prev.resourceCurrent, [pool.id]: clamped },
                      }
                );
              };

              return (
                <div key={pool.id} className="rounded-md border border-border-subtle bg-canvas p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-bold text-ink">{pool.name}</span>
                      {pool.dieSize && (
                        <button
                          type="button"
                          onClick={() => {
                            const sides = Number(pool.dieSize!.slice(1));
                            const r = rollDiceExpression(1, sides, 0);
                            onRoll(`${pool.name} (${pool.dieSize})`, r.detail, r.total);
                          }}
                          className="rounded border border-border-strong bg-surface px-2 py-0.5 text-xs font-bold text-accent hover:bg-elevated"
                        >
                          Roll {pool.dieSize}
                        </button>
                      )}
                      <span className="text-xs uppercase text-ink-muted">({pool.recharge.replace(/_/g, '/')})</span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPoolVal(pool.current - 1)}
                        className="h-6 w-6 rounded border border-border-subtle bg-surface text-sm font-bold text-ink hover:border-border-strong"
                      >
                        -
                      </button>
                      <span className="min-w-12 text-center text-sm font-bold text-ink">
                        {pool.current} / {pool.max}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPoolVal(pool.current + 1)}
                        className="h-6 w-6 rounded border border-border-subtle bg-surface text-sm font-bold text-ink hover:border-border-strong"
                      >
                        +
                      </button>
                      {isCustom && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              customResources: (prev.customResources ?? []).filter((r) => r.id !== pool.id),
                            }))
                          }
                          className="no-print ml-1 text-sm font-bold text-danger"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  </div>

                  {pool.max <= 12 ? (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {Array.from({ length: pool.max }).map((_, idx) => {
                        const filled = idx < pool.current;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setPoolVal(idx + 1 === pool.current ? idx : idx + 1)}
                            className={`wow-pip h-4 w-4 rounded-full border border-border-strong transition ${
                              filled ? 'bg-resource' : 'bg-surface'
                            }`}
                          />
                        );
                      })}
                    </div>
                  ) : (
                    <div className="wow-bar-track mt-2 h-2.5 w-full overflow-hidden rounded-full">
                      <div
                        className="wow-bar-fill h-full rounded-full bg-resource transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, (pool.current / Math.max(1, pool.max)) * 100))}%` }}
                      />
                    </div>
                  )}

                  <p className="mt-1.5 text-sm leading-snug text-ink-secondary">{pool.description}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Equipped Attacks & Quick Combat Rolls (Weapons + Artifacts) */}
      <div className="sheet-card space-y-2.5 rounded-xl p-4">
        <GrimoireSectionHeader
          title="EQUIPPED ATTACKS & COMBAT"
          icon="swords"
          align="split"
          variant="ribbon"
          rightSlot={
            <div className="no-print flex items-center gap-1.5">
              <select
                value={weaponToAdd}
                onChange={(e) => setWeaponToAdd(e.target.value)}
                className="wow-input max-w-40 rounded border border-border-subtle bg-canvas px-2 py-1 text-sm text-ink"
              >
                {weaponItems.map((w) => (
                  <option key={w.id} value={w.id}>{w.name}</option>
                ))}
              </select>
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    inventory: [
                      ...prev.inventory,
                      {
                        instanceId: `wpn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                        itemId: weaponToAdd,
                        quantity: 1,
                        equipped: true,
                      },
                    ],
                  }))
                }
                className="wow-btn-secondary rounded border border-border-strong bg-elevated px-2.5 py-0.5 text-[13px] font-bold text-ink hover:bg-inset"
              >
                + Weapon
              </button>
              <button
                type="button"
                onClick={() => setShowCustomAtk((v) => !v)}
                className="wow-btn-secondary rounded border border-border-subtle bg-canvas px-2.5 py-0.5 text-[13px] font-semibold text-ink-secondary hover:text-ink"
              >
                + Custom
              </button>
            </div>
          }
        />

        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-border-subtle text-xs font-bold uppercase text-ink-muted">
              <th className="py-1.5">NAME</th>
              <th className="py-1.5 text-center">ATK</th>
              <th className="py-1.5 text-right">DAMAGE / TYPE</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-subtle">
            {derived.weaponAttacks.map((atk) => {
              const atkAdvState = resolveAdvState(
                derived.rollModifiers.attackAdvantage,
                derived.rollModifiers.attackDisadvantage
              );
              return (
                <tr key={atk.instanceId}>
                  <td className="py-2 pr-2">
                    <div className="flex items-start gap-2">
                      <WowIconSlot size="sm" rarity={atk.rarity} className="mt-0.5">
                        <GrimoireIcon
                          kind="swords"
                          className={`h-4 w-4 ${atk.rarity ? rarityTextClass(atk.rarity) : 'text-accent'}`}
                        />
                      </WowIconSlot>
                      <div className="min-w-0 flex-1">
                        {atk.isCustomItem ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className={`font-bold ${atk.rarity ? rarityTextClass(atk.rarity) : 'text-ink'}`}>
                              {atk.name}
                            </span>
                            {atk.isHeirloom && (
                              <span className="rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-1.5 py-0.5 text-[10px] font-bold uppercase text-rarity-heirloom">
                                HEIRLOOM
                              </span>
                            )}
                            {atk.isHeirloom && (
                              <button
                                type="button"
                                onClick={() => setViewHeirloomId(atk.itemId)}
                                className="no-print inline-flex items-center gap-1 rounded border border-rarity-heirloom-border bg-surface px-1.5 py-0.5 text-[10px] font-bold text-rarity-heirloom hover:bg-rarity-heirloom-soft"
                              >
                                <Eye className="h-3 w-3" /> View Card
                              </button>
                            )}
                          </div>
                        ) : (
                          <RuleTrigger entry={lookupRuleEntry('item', atk.itemId)}>
                            <div className="font-bold text-ink hover:text-accent">{atk.name}</div>
                          </RuleTrigger>
                        )}
                        <div className="text-xs text-ink-muted">
                          {atk.rangeLabel}
                          {atk.notes.length > 0 ? ` · ${atk.notes.join('; ')}` : ''}
                        </div>
                        {atk.mastery && (
                          <div className="mt-1">
                            <span
                              title={atk.mastery.notes ?? atk.mastery.formattedLabel}
                              className="inline-block rounded border border-rarity-heirloom-border/70 bg-rarity-heirloom-soft px-1.5 py-0.5 text-[11px] font-bold text-rarity-heirloom"
                            >
                              Mastery: {atk.mastery.formattedLabel}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                    {atk.isCustomItem && atk.charges && (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span className="text-xs font-bold text-ink-muted">
                          Charges {atk.charges.current}/{atk.charges.max}:
                        </span>
                        {Array.from({ length: Math.min(10, atk.charges.max) }).map((_, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => ({
                                ...prev,
                                customItems: (prev.customItems ?? []).map((ci) =>
                                  ci.id === atk.itemId && ci.charges
                                    ? {
                                        ...ci,
                                        charges: {
                                          ...ci.charges,
                                          current: idx + 1 === ci.charges.current ? idx : idx + 1,
                                        },
                                      }
                                    : ci
                                ),
                              }))
                            }
                            className={`h-3 w-3 rounded-full border border-border-strong ${
                              idx < atk.charges!.current ? 'bg-resource' : 'bg-surface'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="py-2 text-center">
                    <button
                      type="button"
                      onClick={() => {
                        const r = rollD20WithState(atk.attackBonus, atkAdvState);
                        onRoll(`${atk.name} Attack`, r.detail, r.total, r.advState, r.natFlag);
                      }}
                      className="rounded border border-border-subtle bg-elevated px-2.5 py-1 text-sm font-bold text-ink hover:border-border-strong"
                      title="Click to roll attack d20"
                    >
                      {formatSigned(atk.attackBonus)}
                    </button>
                  </td>
                  <td className="py-2 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        const dmg = rollDamageString(atk.damageExpression);
                        onRoll(`${atk.name} Damage`, `${dmg.detail} (${atk.damageType})`, dmg.total);
                      }}
                      className="inline-block rounded border border-border-subtle bg-canvas px-2.5 py-1 text-sm font-semibold text-ink hover:border-border-strong hover:bg-elevated"
                      title="Click to roll weapon damage"
                    >
                      {atk.damageExpression} {atk.damageType}
                    </button>
                  </td>
                </tr>
              );
            })}

            {(character.customAttacks ?? []).map((ca) => (
              <tr key={ca.id}>
                <td className="py-2 pr-2">
                  <div className="flex items-center gap-2 font-bold text-ink">
                    <WowIconSlot size="sm">
                      <GrimoireIcon kind="swords" className="h-4 w-4 text-accent" />
                    </WowIconSlot>
                    <span>{ca.name}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          customAttacks: (prev.customAttacks ?? []).filter((x) => x.id !== ca.id),
                        }))
                      }
                      className="no-print text-danger"
                    >
                      ×
                    </button>
                  </div>
                </td>
                <td className="py-2 text-center font-bold text-ink">{ca.attackBonus}</td>
                <td className="py-2 text-right text-sm font-semibold text-ink">
                  {ca.damage} {ca.damageType}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {showCustomAtk && (
          <div className="no-print flex flex-wrap items-center gap-1.5 rounded border border-border-subtle bg-canvas p-2 text-sm">
            <input type="text" value={customAtkName} onChange={(e) => setCustomAtkName(e.target.value)} placeholder="Attack / Spell name" className="wow-input flex-1 rounded border border-border-subtle bg-surface px-2 py-1 text-sm" />
            <input type="text" value={customAtkBonus} onChange={(e) => setCustomAtkBonus(e.target.value)} className="wow-input w-16 rounded border border-border-subtle bg-surface px-1.5 py-1 text-center text-sm" />
            <input type="text" value={customAtkDmg} onChange={(e) => setCustomAtkDmg(e.target.value)} className="wow-input w-24 rounded border border-border-subtle bg-surface px-1.5 py-1 text-center text-sm" />
            <input type="text" value={customAtkType} onChange={(e) => setCustomAtkType(e.target.value)} className="wow-input w-24 rounded border border-border-subtle bg-surface px-1.5 py-1 text-sm" />
            <button
              type="button"
              onClick={() => {
                if (!customAtkName.trim()) return;
                onUpdate((prev) => ({
                  ...prev,
                  customAttacks: [
                    ...(prev.customAttacks ?? []),
                    {
                      id: `catk-${Date.now()}`,
                      name: customAtkName.trim(),
                      attackBonus: customAtkBonus,
                      damage: customAtkDmg,
                      damageType: customAtkType,
                    },
                  ],
                }));
                setCustomAtkName('');
                setShowCustomAtk(false);
              }}
              className="wow-btn-primary rounded bg-accent px-2.5 py-1 text-[13px] font-bold text-on-accent"
            >
              Add
            </button>
          </div>
        )}

        <textarea
          rows={2}
          value={character.attackNotes ?? ''}
          onChange={(e) => onUpdate((prev) => ({ ...prev, attackNotes: e.target.value }))}
          placeholder="Ammunition, weapon mastery notes, or quick combat reminders..."
          className="wow-input w-full rounded border border-border-subtle bg-canvas px-2.5 py-1.5 text-sm text-ink placeholder-ink-muted focus:outline-none"
        />
      </div>

      <CustomResourceModal
        open={customResOpen}
        onClose={() => setCustomResOpen(false)}
        onSave={(pool) =>
          onUpdate((prev) => ({
            ...prev,
            customResources: [...(prev.customResources ?? []), pool],
          }))
        }
      />

      <CustomConditionModal
        open={customCondOpen}
        onClose={() => setCustomCondOpen(false)}
        onSave={(cond, saveToHb) => {
          if (saveToHb) void upsertHomebrewCondition(cond);
          onUpdate((prev) => ({
            ...prev,
            customConditions: [...(prev.customConditions ?? []), cond],
          }));
        }}
      />

      <HeirloomCardModal
        open={Boolean(viewHeirloomId)}
        item={(character.customItems ?? []).find((x) => x.id === viewHeirloomId) ?? null}
        derived={derived}
        derivedAttack={derived.weaponAttacks.find((w) => w.itemId === viewHeirloomId)}
        onClose={() => setViewHeirloomId(null)}
        onUpdateUpgradeUses={(itemId, upgradeId, nextUses) =>
          onUpdate((prev) => ({
            ...prev,
            customItems: (prev.customItems ?? []).map((ci) =>
              ci.id === itemId
                ? {
                    ...ci,
                    upgrades: ci.upgrades?.map((u) =>
                      u.id === upgradeId ? { ...u, currentUses: nextUses } : u
                    ),
                  }
                : ci
            ),
          }))
        }
        onUpdateGrantedSpellUses={(itemId, gsId, nextUses) =>
          onUpdate((prev) => ({
            ...prev,
            customItems: (prev.customItems ?? []).map((ci) =>
              ci.id === itemId
                ? {
                    ...ci,
                    grantedSpells: ci.grantedSpells?.map((gs) =>
                      gs.id === gsId ? { ...gs, usesRemaining: nextUses } : gs
                    ),
                  }
                : ci
            ),
          }))
        }
      />
    </div>
  );
}
