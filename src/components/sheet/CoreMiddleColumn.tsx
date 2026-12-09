import { useState } from 'react';
import { Dices, Eye, Heart, Hourglass, Moon, Plus, Swords, X } from 'lucide-react';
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
import { GrimoireSectionHeader } from './SheetOrnaments.js';
import { CustomConditionModal, CustomResourceModal } from '../homebrew/CustomPowerModals.js';
import { HeirloomCardModal } from '../homebrew/HeirloomCardModal.js';
import { ProficienciesSection } from './CoreLeftColumn.js';

type UpdateFn = (updater: (prev: CharacterState) => CharacterState) => void;
type RollFn = (label: string, detail: string, total: number, advState?: AdvState, natFlag?: 'nat20' | 'nat1') => void;

function StatTile({
  label,
  value,
  suffix,
  corner,
  onClick,
  title,
}: {
  label: string;
  value: React.ReactNode;
  suffix?: string;
  corner?: React.ReactNode;
  onClick?: () => void;
  title?: string;
}) {
  const valueEl = <span className="text-[30px] font-bold leading-none text-text">{value}</span>;
  return (
    <div className="group sheet-card relative flex flex-col gap-2 px-3.5 py-3" title={title}>
      <span className="tile-label">{label}</span>
      <div className="flex min-w-0 items-baseline gap-2">
        {onClick ? (
          <button type="button" onClick={onClick} className="hover:[&>span]:text-accent-text" title={`Roll ${label.toLowerCase()}`}>
            {valueEl}
          </button>
        ) : (
          valueEl
        )}
        {suffix && <span className="min-w-0 truncate text-[11px] text-text-muted">{suffix}</span>}
      </div>
      {corner && <div className="absolute right-1.5 top-1.5">{corner}</div>}
    </div>
  );
}

export function CoreMiddleColumn({
  character,
  derived,
  onUpdate,
  onRoll,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: UpdateFn;
  onRoll: RollFn;
}) {
  const [hpAmount, setHpAmount] = useState(5);
  const [hpPulse, setHpPulse] = useState<'damage' | 'heal' | null>(null);
  const [weaponToAdd, setWeaponToAdd] = useState(ITEMS_DATA.find((i) => i.category === 'weapon')?.id ?? 'longsword');
  const [showAddAtk, setShowAddAtk] = useState(false);
  const [customAtkName, setCustomAtkName] = useState('');
  const [customAtkBonus, setCustomAtkBonus] = useState('+4');
  const [customAtkDmg, setCustomAtkDmg] = useState('1d8+2');
  const [customAtkType, setCustomAtkType] = useState('Fire');
  const [viewHeirloomId, setViewHeirloomId] = useState<string | null>(null);

  const triggerPulse = (kind: 'damage' | 'heal') => {
    setHpPulse(kind);
    setTimeout(() => setHpPulse(null), 580);
  };

  const hdEntries = (Object.entries(derived.hitDiceMax) as [DieSize, number][]).filter(([, max]) => max > 0);
  const totalHdMax = hdEntries.reduce((s, [, m]) => s + m, 0);
  const totalHdUsed = hdEntries.reduce((s, [d]) => s + (character.hitDiceUsed[d] ?? 0), 0);
  const remainingHd = Math.max(0, totalHdMax - totalHdUsed);

  const maxHp = Math.max(1, derived.maxHp);
  const hpPct = Math.max(0, Math.min(100, (character.currentHp / maxHp) * 100));
  const tempPct = Math.min(100 - hpPct, (character.tempHp / maxHp) * 100);

  const handleDamage = () => {
    const amt = Math.max(0, hpAmount);
    if (amt === 0) return;
    triggerPulse('damage');
    onUpdate((prev) => {
      const absorb = Math.min(prev.tempHp, amt);
      const rem = amt - absorb;
      return { ...prev, tempHp: prev.tempHp - absorb, currentHp: Math.max(0, prev.currentHp - rem) };
    });
  };

  const handleHeal = () => {
    const amt = Math.max(0, hpAmount);
    if (amt === 0) return;
    triggerPulse('heal');
    onUpdate((prev) => ({ ...prev, currentHp: Math.min(derived.maxHp, prev.currentHp + amt) }));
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

  const breakdownTitle = (key: string, fallback: string): string => {
    const list = derived.modifierBreakdowns[key];
    if (!list || list.length === 0) return fallback;
    return `${fallback}\nModifiers: ${list.map((m) => `${m.mode} ${m.value} (${m.sourceLabel})`).join(', ')}`;
  };

  const overrideFor = (
    key: 'ac' | 'initiative' | 'speedWalk',
    label: string,
    computedValue: number
  ) => (
    <OverridePopover
      compact
      label={label}
      computedValue={computedValue}
      overrideValue={character.manualOverrides[key]}
      onSetOverride={(v) => onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, [key]: v } }))}
      onClearOverride={() =>
        onUpdate((prev) => {
          const next = { ...prev.manualOverrides };
          delete next[key];
          return { ...prev, manualOverrides: next };
        })
      }
    />
  );

  const sc = derived.spellcasting;
  const atkAdvState = resolveAdvState(derived.rollModifiers.attackAdvantage, derived.rollModifiers.attackDisadvantage);

  return (
    <div className="sheet-col">
      {/* Combat */}
      <section className="space-y-3.5">
        <GrimoireSectionHeader title="Combat" />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatTile
            label="Armor Class"
            value={derived.armorClass}
            suffix={derived.acFormulaUsed}
            title={breakdownTitle('ac', derived.acFormulaUsed)}
            corner={overrideFor('ac', 'Armor Class', derived.armorClass)}
          />
          <StatTile
            label="Initiative"
            value={formatSigned(derived.initiative)}
            suffix="DEX"
            title={breakdownTitle('initiative', `DEX ${formatSigned(derived.modifiers.dex)}`)}
            corner={overrideFor('initiative', 'Initiative', derived.initiative)}
            onClick={() => {
              const r = rollD20WithState(
                derived.initiative,
                derived.rollModifiers.abilityCheckDisadvantage ? 'disadvantage' : 'normal'
              );
              onRoll('Initiative Roll', r.detail, r.total, r.advState, r.natFlag);
            }}
          />
          <StatTile
            label="Speed"
            value={derived.speeds.walk}
            suffix={derived.speeds.climb > 0 ? `ft. walk · climb ${derived.speeds.climb}` : 'ft. walk'}
            title={breakdownTitle('speed', `Walk ${derived.speeds.walk} ft.${derived.senses.length ? `\n${derived.senses.join(', ')}` : ''}`)}
            corner={overrideFor('speedWalk', 'Walk Speed', derived.speeds.walk)}
          />
          {sc.hasSpellcasting && sc.spellSaveDc !== undefined ? (
            <StatTile label="Spell DC" value={sc.spellSaveDc} suffix={sc.primaryAbility?.toUpperCase()} />
          ) : (
            <StatTile label="Racial DC" value={sc.racialTraitDc} suffix="traits" />
          )}
        </div>
      </section>

      {/* Hit points */}
      <div
        className={`sheet-card space-y-3.5 p-[18px] transition ${
          hpPulse === 'damage' ? 'hp-pulse-damage' : hpPulse === 'heal' ? 'hp-pulse-heal' : ''
        }`}
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="tile-label">Hit Points</span>
              {derived.isBloodied && (
                <RuleTrigger entry={lookupRuleEntry('condition', 'bloodied')}>
                  <span className="rounded-full bg-danger px-2 py-px text-[10px] font-bold uppercase text-on-accent">
                    Bloodied
                  </span>
                </RuleTrigger>
              )}
            </div>
            <div className="group flex items-baseline gap-1.5" title={breakdownTitle('maxHp', `Max HP ${derived.maxHp}`)}>
              <input
                type="number"
                aria-label="Current HP"
                min={0}
                max={derived.maxHp * 2}
                value={character.currentHp}
                onChange={(e) => onUpdate((prev) => ({ ...prev, currentHp: Math.max(0, Number(e.target.value) || 0) }))}
                className="stat-number-input bare-input w-[3.2ch] text-[40px] font-bold leading-none text-text"
                style={{ width: `${Math.max(2, String(character.currentHp).length) + 0.6}ch` }}
              />
              <span className="text-lg text-text-muted">/ {derived.maxHp}</span>
              <OverridePopover
                compact
                label="Max HP"
                computedValue={derived.maxHp}
                overrideValue={character.manualOverrides.maxHp}
                onSetOverride={(v) => onUpdate((prev) => ({ ...prev, manualOverrides: { ...prev.manualOverrides, maxHp: v } }))}
                onClearOverride={() =>
                  onUpdate((prev) => {
                    const next = { ...prev.manualOverrides };
                    delete next.maxHp;
                    return { ...prev, manualOverrides: next };
                  })
                }
              />
              <label className="ml-1 inline-flex items-center rounded-full border border-accent bg-accent-soft px-2 py-px text-[11px] font-semibold text-accent-text">
                +
                <input
                  type="number"
                  aria-label="Temporary HP"
                  min={0}
                  value={character.tempHp}
                  onChange={(e) => onUpdate((prev) => ({ ...prev, tempHp: Math.max(0, Number(e.target.value) || 0) }))}
                  className="stat-number-input w-[2.6ch] bg-transparent text-center focus:outline-none"
                />
                temp
              </label>
            </div>
          </div>

          <div className="no-print flex items-center gap-2">
            <input
              type="number"
              aria-label="Damage or Heal Amount"
              min={1}
              value={hpAmount}
              onChange={(e) => setHpAmount(Math.max(0, Number(e.target.value) || 0))}
              className="wow-input h-9 w-[72px] px-2.5 text-sm font-semibold"
              title="Damage / Heal amount"
            />
            <button
              type="button"
              onClick={handleHeal}
              title="Heal HP"
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-success px-3 text-[13px] font-semibold text-success hover:bg-surface-2"
            >
              <Heart className="h-3.5 w-3.5" />
              Heal
            </button>
            <button
              type="button"
              onClick={handleDamage}
              title="Apply Damage (absorbs Temp HP first)"
              className="inline-flex h-9 items-center gap-1.5 rounded-md bg-danger px-3 text-[13px] font-semibold text-on-danger hover:opacity-90"
            >
              <Swords className="h-3.5 w-3.5" />
              Damage
            </button>
          </div>
        </div>

        <div className="flex h-2.5 overflow-hidden rounded-full bg-hp-track" aria-hidden="true">
          <div className={`h-full transition-all duration-300 ${derived.isBloodied ? 'bg-danger' : 'bg-success'}`} style={{ width: `${hpPct}%` }} />
          {tempPct > 0 && <div className="h-full bg-accent" style={{ width: `${tempPct}%` }} />}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[11px] text-text-muted">
            <span>Death saves</span>
            <span className="text-success" aria-hidden="true">✓</span>
            {[1, 2, 3].map((n) => (
              <button
                key={`s${n}`}
                type="button"
                aria-label={`Death save success ${n}`}
                aria-pressed={character.deathSaves.successes >= n}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    deathSaves: { ...prev.deathSaves, successes: prev.deathSaves.successes === n ? n - 1 : n },
                  }))
                }
                className={`h-3.5 w-3.5 rounded-full border-[1.5px] ${
                  character.deathSaves.successes >= n ? 'border-success bg-success' : 'border-text-muted'
                }`}
              />
            ))}
            <X className="ml-2 h-3 w-3" aria-hidden="true" />
            {[1, 2, 3].map((n) => (
              <button
                key={`f${n}`}
                type="button"
                aria-label={`Death save failure ${n}`}
                aria-pressed={character.deathSaves.failures >= n}
                onClick={() =>
                  onUpdate((prev) => ({
                    ...prev,
                    deathSaves: { ...prev.deathSaves, failures: prev.deathSaves.failures === n ? n - 1 : n },
                  }))
                }
                className={`h-3.5 w-3.5 rounded-full border-[1.5px] ${
                  character.deathSaves.failures >= n ? 'border-danger bg-danger' : 'border-text-muted'
                }`}
              />
            ))}
          </div>
          <div className="no-print flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={remainingHd <= 0}
              onClick={handleSpendHitDie}
              title="Spend one hit die and roll healing"
              className="topbar-btn h-8 text-text disabled:opacity-50"
            >
              <Dices className="h-3.5 w-3.5" />
              Hit die {remainingHd}/{totalHdMax}
            </button>
            <button
              type="button"
              onClick={() => onUpdate((prev) => applyShortRest(prev, derived.resourcePools, {}, 0, derived.maxHp))}
              className="topbar-btn h-8 text-text"
            >
              <Hourglass className="h-3.5 w-3.5" />
              Short Rest
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdate((prev) => applyLongRest(prev, derived.resourcePools, derived.maxHp, derived.hitDiceMax))
              }
              className="topbar-btn h-8 text-text"
            >
              <Moon className="h-3.5 w-3.5" />
              Long Rest
            </button>
          </div>
        </div>
      </div>

      {/* Attacks */}
      <section className="space-y-3.5">
        <GrimoireSectionHeader
          title="Attacks"
          rightSlot={
            <button
              type="button"
              onClick={() => setShowAddAtk((v) => !v)}
              aria-expanded={showAddAtk}
              className="no-print inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
            >
              <Plus className="h-3 w-3" /> Add attack
            </button>
          }
        />

        {showAddAtk && (
          <div className="no-print space-y-2 rounded-md border border-border bg-surface p-3 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Weapon to add"
                value={weaponToAdd}
                onChange={(e) => setWeaponToAdd(e.target.value)}
                className="wow-input h-8 max-w-52 px-2 text-sm"
              >
                {weaponItems.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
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
                className="wow-btn-secondary text-[13px]"
              >
                + Weapon
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input type="text" value={customAtkName} onChange={(e) => setCustomAtkName(e.target.value)} placeholder="Custom attack name" aria-label="Custom attack name" className="wow-input h-8 min-w-40 flex-1 px-2 text-sm" />
              <input type="text" value={customAtkBonus} onChange={(e) => setCustomAtkBonus(e.target.value)} aria-label="Custom attack bonus" className="wow-input h-8 w-16 px-1.5 text-center text-sm" />
              <input type="text" value={customAtkDmg} onChange={(e) => setCustomAtkDmg(e.target.value)} aria-label="Custom attack damage" className="wow-input h-8 w-24 px-1.5 text-center text-sm" />
              <input type="text" value={customAtkType} onChange={(e) => setCustomAtkType(e.target.value)} aria-label="Custom attack damage type" className="wow-input h-8 w-24 px-1.5 text-sm" />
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
                }}
                className="wow-btn-primary text-[13px]"
              >
                Add custom
              </button>
            </div>
          </div>
        )}

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[520px] text-left text-[13px]">
            <thead>
              <tr className="bg-surface-2">
                {['Weapon', 'Hit', 'Damage', 'Mastery', 'Range'].map((h) => (
                  <th key={h} className="tile-label px-3.5 py-2.5 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {derived.weaponAttacks.map((atk, idx) => (
                <tr key={atk.instanceId} className={`border-t border-border ${idx % 2 === 0 ? 'bg-surface' : ''}`}>
                  <td className="px-3.5 py-2.5 align-top">
                    {atk.isCustomItem ? (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`font-semibold ${atk.rarity ? rarityTextClass(atk.rarity) : 'text-text'}`}>{atk.name}</span>
                        {atk.isHeirloom && (
                          <button
                            type="button"
                            onClick={() => setViewHeirloomId(atk.itemId)}
                            className="no-print inline-flex items-center gap-1 rounded border border-rarity-heirloom-border px-1.5 py-px text-[10px] font-bold uppercase text-rarity-heirloom hover:bg-rarity-heirloom-soft"
                          >
                            <Eye className="h-3 w-3" /> Card
                          </button>
                        )}
                      </div>
                    ) : (
                      <RuleTrigger entry={lookupRuleEntry('item', atk.itemId)}>
                        <span className={`font-semibold hover:text-accent-text ${atk.rarity ? rarityTextClass(atk.rarity) : 'text-text'}`}>
                          {atk.name}
                        </span>
                      </RuleTrigger>
                    )}
                    {atk.notes.length > 0 && <div className="text-[11px] text-text-muted">{atk.notes.join('; ')}</div>}
                    {atk.isCustomItem && atk.charges && (
                      <div className="mt-1 flex flex-wrap items-center gap-1">
                        <span className="text-[11px] text-text-muted">
                          Charges {atk.charges.current}/{atk.charges.max}
                        </span>
                        {Array.from({ length: Math.min(10, atk.charges.max) }).map((_, i) => (
                          <button
                            key={i}
                            type="button"
                            aria-label={`Charge ${i + 1}`}
                            onClick={() =>
                              onUpdate((prev) => ({
                                ...prev,
                                customItems: (prev.customItems ?? []).map((ci) =>
                                  ci.id === atk.itemId && ci.charges
                                    ? { ...ci, charges: { ...ci.charges, current: i + 1 === ci.charges.current ? i : i + 1 } }
                                    : ci
                                ),
                              }))
                            }
                            className="pip-sq h-2.5 w-2.5"
                            data-on={i < atk.charges!.current}
                          />
                        ))}
                      </div>
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 align-top">
                    <button
                      type="button"
                      onClick={() => {
                        const r = rollD20WithState(atk.attackBonus, atkAdvState);
                        onRoll(`${atk.name} Attack`, r.detail, r.total, r.advState, r.natFlag);
                      }}
                      className="font-semibold text-accent-text hover:underline"
                      title="Roll attack"
                    >
                      {formatSigned(atk.attackBonus)}
                    </button>
                  </td>
                  <td className="px-3.5 py-2.5 align-top">
                    <button
                      type="button"
                      onClick={() => {
                        const dmg = rollDamageString(atk.damageExpression);
                        onRoll(`${atk.name} Damage`, `${dmg.detail} (${atk.damageType})`, dmg.total);
                      }}
                      className="text-left text-text hover:text-accent-text"
                      title="Roll damage"
                    >
                      {atk.damageExpression} {atk.damageType.toLowerCase()}
                    </button>
                  </td>
                  <td className="px-3.5 py-2.5 align-top text-text" title={atk.mastery?.notes ?? atk.mastery?.formattedLabel}>
                    {atk.mastery ? atk.mastery.name : '—'}
                    {atk.mastery && <span className="block text-[11px] text-text-muted">DC {atk.mastery.dc}</span>}
                  </td>
                  <td className="px-3.5 py-2.5 align-top text-text">{atk.rangeLabel}</td>
                </tr>
              ))}

              {(character.customAttacks ?? []).map((ca, i) => (
                <tr
                  key={ca.id}
                  className={`border-t border-border ${(derived.weaponAttacks.length + i) % 2 === 0 ? 'bg-surface' : ''}`}
                >
                  <td className="px-3.5 py-2.5 font-semibold text-text">
                    <span className="inline-flex items-center gap-1.5">
                      {ca.name}
                      <button
                        type="button"
                        aria-label={`Remove ${ca.name}`}
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customAttacks: (prev.customAttacks ?? []).filter((x) => x.id !== ca.id),
                          }))
                        }
                        className="no-print text-text-muted hover:text-danger"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const bonus = Number.parseInt(ca.attackBonus, 10);
                        if (Number.isNaN(bonus)) return;
                        const r = rollD20WithState(bonus, atkAdvState);
                        onRoll(`${ca.name} Attack`, r.detail, r.total, r.advState, r.natFlag);
                      }}
                      className="font-semibold text-accent-text hover:underline"
                    >
                      {ca.attackBonus}
                    </button>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const dmg = rollDamageString(ca.damage);
                        onRoll(`${ca.name} Damage`, `${dmg.detail} (${ca.damageType})`, dmg.total);
                      }}
                      className="text-left text-text hover:text-accent-text"
                    >
                      {ca.damage} {ca.damageType.toLowerCase()}
                    </button>
                  </td>
                  <td className="px-3.5 py-2.5 text-text">—</td>
                  <td className="px-3.5 py-2.5 text-text">—</td>
                </tr>
              ))}

              {derived.weaponAttacks.length === 0 && (character.customAttacks ?? []).length === 0 && (
                <tr className="border-t border-border">
                  <td colSpan={5} className="px-3.5 py-3 text-text-muted">
                    No attacks yet. Equip a weapon on the Gear page or add one above.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <textarea
          rows={1}
          value={character.attackNotes ?? ''}
          onChange={(e) => onUpdate((prev) => ({ ...prev, attackNotes: e.target.value }))}
          placeholder="Ammunition, mastery notes or combat reminders…"
          aria-label="Attack notes"
          className="bare-input w-full resize-y px-2 py-1 text-[13px] text-text placeholder:text-text-muted"
        />
      </section>

      {/* Resistances */}
      <section className="space-y-3.5">
        <GrimoireSectionHeader title="Resistances" />
        <div className="flex flex-wrap gap-2">
          {WOW_DAMAGE_SCHOOLS.map((school) => {
            const hasModImm =
              derived.immunities.includes(school.id) || school.mapped5e.some((dt) => derived.immunities.includes(dt));
            const hasInnateRes =
              derived.resistances.includes(school.id) || school.mapped5e.some((dt) => derived.resistances.includes(dt));
            const custom = character.customResistances?.[school.id];
            const isImmune = custom === 'immune' || hasModImm;
            const isResistant = !isImmune && (custom === 'resistant' || hasInnateRes);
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
                title="Click to cycle: none → resistant → immune"
                className={`inline-flex items-center gap-1.5 rounded-sm border px-2.5 py-[5px] text-xs transition ${
                  isImmune
                    ? 'border-text font-semibold text-text'
                    : isResistant
                      ? 'border-border bg-surface-2 font-semibold text-text'
                      : 'border-border text-text-muted hover:text-text'
                }`}
              >
                {school.label}
                {isResistant && <span className="text-[9px] font-bold tracking-wider text-accent-text">RES</span>}
                {isImmune && <span className="text-[9px] font-bold tracking-wider text-accent-text">IMM</span>}
              </button>
            );
          })}
        </div>
        {derived.vulnerabilities.length > 0 && (
          <div className="text-xs font-semibold text-danger">Vulnerable: {derived.vulnerabilities.join(', ')}</div>
        )}
      </section>

      <ProficienciesSection character={character} derived={derived} onUpdate={onUpdate} />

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
                ? { ...ci, upgrades: ci.upgrades?.map((u) => (u.id === upgradeId ? { ...u, currentUses: nextUses } : u)) }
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
                    grantedSpells: ci.grantedSpells?.map((gs) => (gs.id === gsId ? { ...gs, usesRemaining: nextUses } : gs)),
                  }
                : ci
            ),
          }))
        }
      />
    </div>
  );
}

/** Class and custom resource pools (Core page, right column). */
export function ClassResourcesSection({
  character,
  derived,
  onUpdate,
  onRoll,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: UpdateFn;
  onRoll: RollFn;
}) {
  const [customResOpen, setCustomResOpen] = useState(false);
  const primaryClass = getClassById(character.classes[0]?.classId ?? 'warrior');
  const hasCombatClearPool = derived.resourcePools.some((p) => p.clearsOutOfCombat);
  const customPoolIds = new Set((character.customResources ?? []).map((r) => r.id));
  const hunterEntry = character.classes.find((c) => c.classId === 'hunter');

  return (
    <section className="space-y-2">
      <GrimoireSectionHeader
        title={`${primaryClass?.name ?? 'Class'} Resources`}
        rightSlot={
          <div className="no-print flex items-center gap-2">
            {hasCombatClearPool && (
              <button
                type="button"
                onClick={() => onUpdate((prev) => applyEndCombat(prev, derived.resourcePools))}
                className="text-xs font-medium text-accent-text hover:underline"
              >
                End combat
              </button>
            )}
            <button
              type="button"
              onClick={() => setCustomResOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
              title="Add custom pool"
            >
              <Plus className="h-3 w-3" /> Pool
            </button>
          </div>
        }
      />

      {hunterEntry && (
        <div className="flex flex-wrap items-center gap-2 py-1 text-xs">
          <span className="text-text-muted">Hunting tactics</span>
          <div className="seg">
            {[
              { id: 'lone_wolf', label: 'Lone Wolf' },
              { id: 'animal_companion', label: 'Animal Companion' },
            ].map((opt) => {
              const current = hunterEntry.selectedOptions?.hunting_tactics?.[0] ?? 'lone_wolf';
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={current === opt.id}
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
                  className="seg-item px-2 py-1 text-[11px]"
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {derived.resourcePools.length === 0 ? (
        <p className="py-2 text-[13px] text-text-muted">No class resources at this level.</p>
      ) : (
        <div>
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
                  : { ...prev, resourceCurrent: { ...prev.resourceCurrent, [pool.id]: clamped } }
              );
            };
            return (
              <div key={pool.id} className="group flex items-center gap-3 border-b border-border py-2.5" title={pool.description}>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 text-[13px] font-semibold text-text">
                    <span className="truncate">{pool.name}</span>
                    {pool.dieSize && (
                      <button
                        type="button"
                        onClick={() => {
                          const sides = Number(pool.dieSize!.slice(1));
                          const r = rollDiceExpression(1, sides, 0);
                          onRoll(`${pool.name} (${pool.dieSize})`, r.detail, r.total);
                        }}
                        className="no-print rounded border border-border px-1.5 text-[10px] font-semibold text-accent-text hover:border-accent"
                      >
                        Roll {pool.dieSize}
                      </button>
                    )}
                    {isCustom && (
                      <button
                        type="button"
                        aria-label={`Remove ${pool.name}`}
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customResources: (prev.customResources ?? []).filter((r) => r.id !== pool.id),
                          }))
                        }
                        className="no-print text-text-muted opacity-0 hover:text-danger group-hover:opacity-100"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] capitalize text-text-muted">{pool.recharge.replace(/_/g, ' ')}</div>
                </div>
                {pool.max <= 10 ? (
                  <div className="flex flex-wrap justify-end gap-1">
                    {Array.from({ length: pool.max }).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`${pool.name} ${idx + 1}`}
                        onClick={() => setPoolVal(idx + 1 === pool.current ? idx : idx + 1)}
                        className="pip-sq"
                        data-on={idx < pool.current}
                      />
                    ))}
                  </div>
                ) : (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Decrease ${pool.name}`}
                      onClick={() => setPoolVal(pool.current - 1)}
                      className="no-print h-6 w-6 rounded border border-border text-sm text-text hover:border-border-strong"
                    >
                      −
                    </button>
                    <span className="min-w-14 text-center text-[17px] font-bold text-text">
                      {pool.current} / {pool.max}
                    </span>
                    <button
                      type="button"
                      aria-label={`Increase ${pool.name}`}
                      onClick={() => setPoolVal(pool.current + 1)}
                      className="no-print h-6 w-6 rounded border border-border text-sm text-text hover:border-border-strong"
                    >
                      +
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <CustomResourceModal
        open={customResOpen}
        onClose={() => setCustomResOpen(false)}
        onSave={(pool) => onUpdate((prev) => ({ ...prev, customResources: [...(prev.customResources ?? []), pool] }))}
      />
    </section>
  );
}

/** Conditions, forms, exhaustion and custom buffs (Core page, right column). */
export function ConditionsSection({
  character,
  derived,
  onUpdate,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: UpdateFn;
}) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const [customCondOpen, setCustomCondOpen] = useState(false);
  const upsertHomebrewCondition = useHomebrewStore((s) => s.upsertCondition);
  const activeConditionsSet = new Set(character.activeConditions);

  const chip = 'inline-flex items-center gap-1.5 rounded-full border border-accent bg-accent-soft px-2.5 py-1 text-xs font-medium text-accent-text';

  return (
    <section className="space-y-3.5">
      <GrimoireSectionHeader
        title="Conditions"
        rightSlot={
          <label className="no-print flex items-center gap-1.5 text-xs text-text-muted">
            Exhaustion
            <input
              type="number"
              min={0}
              max={6}
              aria-label="Exhaustion level"
              value={character.exhaustionLevel}
              onChange={(e) =>
                onUpdate((prev) => ({ ...prev, exhaustionLevel: Math.max(0, Math.min(6, Number(e.target.value) || 0)) }))
              }
              className="wow-input h-6 w-10 text-center text-xs font-semibold"
            />
          </label>
        }
      />

      <div className="flex flex-wrap gap-2">
        {character.exhaustionLevel > 0 && <span className={chip}>Exhaustion {character.exhaustionLevel}</span>}
        {character.activeFormId && (
          <RuleTrigger entry={lookupRuleEntry('condition', character.activeFormId)}>
            <span className={chip}>
              Form: {CONDITIONS_DATA.find((c) => c.id === character.activeFormId)?.name ?? character.activeFormId}
              <button
                type="button"
                onClick={() => onUpdate((prev) => ({ ...prev, activeFormId: undefined }))}
                aria-label="Deactivate form"
                className="hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          </RuleTrigger>
        )}
        {character.activeConditions.map((cid) => (
          <RuleTrigger key={cid} entry={lookupRuleEntry('condition', cid)}>
            <span className={chip}>
              {CONDITIONS_DATA.find((c) => c.id === cid)?.name ?? cid}
              <button
                type="button"
                onClick={() =>
                  onUpdate((prev) => ({ ...prev, activeConditions: prev.activeConditions.filter((x) => x !== cid) }))
                }
                aria-label="Remove condition"
                className="hover:opacity-70"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          </RuleTrigger>
        ))}
        {(character.customConditions ?? []).map((cc) => (
          <span key={cc.id} className={`${chip} ${cc.active ? '' : 'border-border bg-transparent text-text-muted line-through'}`}>
            <button
              type="button"
              title={cc.active ? 'Click to deactivate' : 'Click to activate'}
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  customConditions: (prev.customConditions ?? []).map((x) => (x.id === cc.id ? { ...x, active: !x.active } : x)),
                }))
              }
            >
              {cc.name}
            </button>
            <button
              type="button"
              aria-label={`Remove ${cc.name}`}
              onClick={() =>
                onUpdate((prev) => ({
                  ...prev,
                  customConditions: (prev.customConditions ?? []).filter((x) => x.id !== cc.id),
                }))
              }
              className="hover:opacity-70"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <button
          type="button"
          onClick={() => setPickerOpen((v) => !v)}
          aria-expanded={pickerOpen}
          className="no-print inline-flex items-center gap-1.5 rounded-full border border-dashed border-border-strong px-2.5 py-1 text-xs font-medium text-text-muted hover:text-text"
        >
          <Plus className="h-3 w-3" /> Add
        </button>
      </div>

      {pickerOpen && (
        <div className="no-print max-h-56 space-y-2.5 overflow-y-auto rounded-md border border-border bg-surface p-3">
          {[
            { title: 'Active forms', cats: ['form'] },
            { title: 'Diseases & hazards', cats: ['unholy_disease', 'hazard'] },
            { title: 'Standard conditions', cats: ['standard_5e'] },
          ].map((grp) => (
            <div key={grp.title}>
              <div className="tile-label mb-1.5">{grp.title}</div>
              <div className="flex flex-wrap gap-1.5">
                {CONDITIONS_DATA.filter((c) => grp.cats.includes(c.category)).map((cond) => {
                  const isForm = cond.category === 'form';
                  const active = isForm ? character.activeFormId === cond.id : activeConditionsSet.has(cond.id);
                  return (
                    <button
                      key={cond.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        onUpdate((prev) => {
                          if (isForm) return { ...prev, activeFormId: prev.activeFormId === cond.id ? undefined : cond.id };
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
                      className={`rounded-full border px-2.5 py-0.5 text-xs ${
                        active ? 'border-accent bg-accent text-on-accent' : 'border-border text-text-muted hover:text-text'
                      }`}
                    >
                      {cond.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => setCustomCondOpen(true)}
            className="text-xs font-medium text-accent-text hover:underline"
          >
            + Custom condition or buff…
          </button>
        </div>
      )}

      {derived.activeConditionReminders.length > 0 && (
        <ul className="space-y-0.5 text-xs text-text-muted">
          {derived.activeConditionReminders.slice(0, 6).map((rem, idx) => (
            <li key={idx}>• {rem}</li>
          ))}
        </ul>
      )}

      <CustomConditionModal
        open={customCondOpen}
        onClose={() => setCustomCondOpen(false)}
        onSave={(cond, saveToHb) => {
          if (saveToHb) void upsertHomebrewCondition(cond);
          onUpdate((prev) => ({ ...prev, customConditions: [...(prev.customConditions ?? []), cond] }));
        }}
      />
    </section>
  );
}
