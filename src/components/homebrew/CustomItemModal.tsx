import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Plus, Sparkles, Trash2, X } from 'lucide-react';
import {
  ABILITIES,
  type AbilityKey,
  type ArtifactTraitEntry,
  type CustomItemEntry,
  type CustomModifier,
  type GrantedSpellEntry,
  type HeirloomUpgrade,
  type ItemRarity,
} from '../../types/index.js';
import { computeHeirloomSpiritSpent, ITEMS_DATA, SPELLS_DATA } from '../../engine/index.js';
import { compressImageFile } from '../../services/imageUtils.js';
import { isHeirloomItem } from '../shared/sheetUtils.js';
import { ModifierListBuilder } from './ModifierListBuilder.js';

const RARITY_OPTIONS: ItemRarity[] = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'artifact', 'heirloom'];
const CATEGORY_OPTIONS: CustomItemEntry['category'][] = [
  'artifact',
  'heirloom',
  'weapon',
  'armor',
  'shield',
  'wondrous',
  'consumable',
  'gear',
];

function createEmptyItem(asHeirloom = false): CustomItemEntry {
  return {
    id: `citem_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    category: asHeirloom ? 'heirloom' : 'artifact',
    rarity: asHeirloom ? 'heirloom' : 'legendary',
    quantity: 1,
    weightLb: 3,
    equipped: true,
    requiresAttunement: !asHeirloom,
    attuned: !asHeirloom,
    damageDice: asHeirloom ? '1d6' : '1d8',
    damageType: asHeirloom ? 'bludgeoning' : 'slashing',
    rangeLabel: '5 ft.',
    modifiers: [],
    grantedSpells: [],
    specialAbilities: [],
    artifactTraits: [],
    loreText: '',
    description: '',
    ...(asHeirloom
      ? {
          isHeirloom: true,
          spiritPointsMax: 3,
          weaponProperties: '',
          weaponMastery: { name: '', saveAbility: 'con' as AbilityKey },
          upgrades: [],
          ancestralLore: '',
        }
      : {}),
  };
}

export function CustomItemModal({
  open,
  initialItem,
  initialHeirloom = false,
  onClose,
  onSave,
}: {
  open: boolean;
  initialItem?: CustomItemEntry | null;
  initialHeirloom?: boolean;
  onClose: () => void;
  onSave: (item: CustomItemEntry, saveToHomebrewLibrary: boolean) => void;
}) {
  const [draft, setDraft] = useState<CustomItemEntry>(createEmptyItem());
  const [hasCharges, setHasCharges] = useState(false);
  const [saveToHomebrew, setSaveToHomebrew] = useState(true);
  const [presetId, setPresetId] = useState('');
  const [pickSpellId, setPickSpellId] = useState(SPELLS_DATA[0]?.id ?? 'fireball');
  const [gsUsesMax, setGsUsesMax] = useState<string>('1');
  const [gsRecharge, setGsRecharge] = useState<'short' | 'long' | 'dawn'>('long');
  const [gsFixedAtk, setGsFixedAtk] = useState<string>('');
  const [gsFixedDc, setGsFixedDc] = useState<string>('');
  const [inlineSpellName, setInlineSpellName] = useState('');
  const [inlineSpellLvl, setInlineSpellLvl] = useState(1);
  const [inlineSpellDmg, setInlineSpellDmg] = useState('2d6 Fire');
  const [inlineSpellDesc, setInlineSpellDesc] = useState('');
  const [abilityName, setAbilityName] = useState('');
  const [abilityDesc, setAbilityDesc] = useState('');
  const [traitName, setTraitName] = useState('');
  const [traitDesc, setTraitDesc] = useState('');
  const [upName, setUpName] = useState('');
  const [upLevel, setUpLevel] = useState<string>('1');
  const [upSpiritCost, setUpSpiritCost] = useState<string>('1');
  const [upLimited, setUpLimited] = useState(false);
  const [upMaxUses, setUpMaxUses] = useState<string>('');
  const [upRecharge, setUpRecharge] = useState<'none' | 'short' | 'long' | 'dawn'>('short');
  const [upDesc, setUpDesc] = useState('');
  const [artError, setArtError] = useState<string | null>(null);
  const artworkInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (initialItem) {
      setDraft(JSON.parse(JSON.stringify(initialItem)));
      setHasCharges(Boolean(initialItem.charges));
    } else {
      setDraft(createEmptyItem(initialHeirloom));
      setHasCharges(false);
    }
    setPresetId('');
    setArtError(null);
  }, [open, initialItem, initialHeirloom]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const applyPreset = (itemId: string) => {
    setPresetId(itemId);
    const found = ITEMS_DATA.find((i) => i.id === itemId);
    if (!found) return;
    setDraft((prev) => ({
      ...prev,
      name: `${found.name} of Azeroth`,
      category:
        found.category === 'weapon' || found.category === 'armor' || found.category === 'shield'
          ? found.category
          : 'wondrous',
      weightLb: found.weightLb,
      damageDice: found.damageDice,
      damageType: found.damageType,
      isFirearm: found.isFirearm,
      baseAc: found.baseAc,
      armorType: found.armorType,
      dexCap: found.dexCap,
      description: found.description,
    }));
  };

  const buildGrantedTimingAndFixed = (): Partial<GrantedSpellEntry> => {
    const parsedUses = gsUsesMax.trim() !== '' ? Math.max(1, Number(gsUsesMax) || 1) : undefined;
    const parsedAtk = gsFixedAtk.trim() !== '' && !Number.isNaN(Number(gsFixedAtk)) ? Number(gsFixedAtk) : undefined;
    const parsedDc = gsFixedDc.trim() !== '' && !Number.isNaN(Number(gsFixedDc)) ? Number(gsFixedDc) : undefined;
    return {
      ...(hasCharges
        ? { chargeCost: 1, recharge: 'charges' as const }
        : parsedUses
          ? { usesMax: parsedUses, usesRemaining: parsedUses, recharge: gsRecharge }
          : {}),
      ...(typeof parsedAtk === 'number' ? { fixedAttackBonus: parsedAtk } : {}),
      ...(typeof parsedDc === 'number' ? { fixedSaveDc: parsedDc } : {}),
    };
  };

  const addGrantedSrdSpell = () => {
    const sp = SPELLS_DATA.find((s) => s.id === pickSpellId);
    if (!sp) return;
    const entry: GrantedSpellEntry = {
      id: `gs_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      spellId: sp.id,
      ...buildGrantedTimingAndFixed(),
    };
    setDraft((p) => ({ ...p, grantedSpells: [...(p.grantedSpells ?? []), entry] }));
  };

  const addInlineCustomSpell = () => {
    if (!inlineSpellName.trim()) return;
    const [dmgF, dmgT] = inlineSpellDmg.trim().split(/\s+/, 2);
    const timing = buildGrantedTimingAndFixed();
    const entry: GrantedSpellEntry = {
      id: `gs_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      customSpell: {
        id: `gsp_${Date.now()}`,
        name: inlineSpellName.trim(),
        level: inlineSpellLvl,
        school: 'Evocation',
        castingTime: '1 action',
        range: '60 feet',
        components: 'V, S',
        duration: 'Instantaneous',
        concentration: false,
        ritual: false,
        attackRoll: typeof timing.fixedAttackBonus === 'number',
        damageFormula: dmgF || undefined,
        damageType: dmgT || 'Magic',
        description: inlineSpellDesc.trim() || `Cast via ${draft.name || 'Artifact'}.`,
      },
      ...timing,
    };
    setDraft((p) => ({ ...p, grantedSpells: [...(p.grantedSpells ?? []), entry] }));
    setInlineSpellName('');
    setInlineSpellDesc('');
  };

  const addHeirloomUpgrade = () => {
    if (!upName.trim()) return;
    const parsedMax = upMaxUses.trim() !== '' ? Math.max(1, Number(upMaxUses) || 1) : undefined;
    const parsedLvl = upLevel.trim() !== '' && !Number.isNaN(Number(upLevel)) ? Number(upLevel) : undefined;
    const up: HeirloomUpgrade = {
      id: `up_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      name: upName.trim(),
      ...(typeof parsedLvl === 'number' ? { level: parsedLvl } : {}),
      spiritCost: Math.max(0, Number(upSpiritCost) || 0),
      ...(upLimited ? { limited: true } : {}),
      description: upDesc.trim(),
      ...(typeof parsedMax === 'number'
        ? { maxUses: parsedMax, currentUses: parsedMax, recharge: upRecharge }
        : {}),
    };
    setDraft((p) => ({ ...p, upgrades: [...(p.upgrades ?? []), up] }));
    setUpName('');
    setUpDesc('');
    setUpLimited(false);
    setUpMaxUses('');
  };

  const heirloomMode = isHeirloomItem(draft);
  const spiritSpent = computeHeirloomSpiritSpent(draft.upgrades);

  const handleSubmit = () => {
    const finalName = draft.name.trim() || 'Unnamed Relic';
    const normalizedMods: CustomModifier[] = (draft.modifiers ?? []).map((m) => ({
      ...m,
      sourceLabel: m.sourceLabel || finalName,
    }));
    const finalItem: CustomItemEntry = {
      ...draft,
      name: finalName,
      modifiers: normalizedMods,
      ...(hasCharges
        ? {
            charges: draft.charges ?? {
              current: 6,
              max: 6,
              rechargeRule: 'dawn',
            },
          }
        : { charges: undefined }),
    };
    onSave(finalItem, saveToHomebrew);
    onClose();
  };

  return (
    <div data-hoa-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="sheet-paper modal-faction-frame flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-5 py-3 text-chrome-ink">
          <div>
            <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
              {initialItem ? 'Edit Special Gear / Artifact' : 'Create Extraordinary Gear or Artifact Weapon'}
            </h3>
            <p className="text-[11px] text-chrome-muted">
              Supports arbitrary stat modifiers, attunement gating, charges, granted spells &amp; artifact traits
            </p>
          </div>
          <button type="button" onClick={onClose} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-5 text-xs">
          {/* Optional Preset */}
          {!initialItem && (
            <div className="flex flex-wrap items-center gap-2 rounded border border-border-subtle bg-elevated px-3 py-2">
              <span className="font-bold uppercase text-ink-muted">Start from Compendium Base:</span>
              <select
                value={presetId}
                onChange={(e) => applyPreset(e.target.value)}
                className="flex-1 rounded border border-border-subtle bg-surface px-2 py-1 text-xs text-ink"
              >
                <option value="">-- Blank Custom Artifact / Item --</option>
                {ITEMS_DATA.map((i) => (
                  <option key={i.id} value={i.id}>{i.name} ({i.category})</option>
                ))}
              </select>
            </div>
          )}

          {/* Core Identity */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Item Name</label>
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="e.g. Ashbringer, Atiesh, Shield of Stormwind"
                className="w-full rounded border border-border-strong bg-surface px-2.5 py-1.5 font-bold text-ink"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Category</label>
              <select
                value={draft.category}
                onChange={(e) => {
                  const cat = e.target.value as CustomItemEntry['category'];
                  setDraft({
                    ...draft,
                    category: cat,
                    ...(cat === 'heirloom' ? { isHeirloom: true, rarity: 'heirloom' } : {}),
                  });
                }}
                className="w-full rounded border border-border-strong bg-surface px-2 py-1.5 font-semibold capitalize text-ink"
              >
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Rarity</label>
              <select
                value={draft.rarity}
                onChange={(e) => {
                  const rar = e.target.value as ItemRarity;
                  setDraft({
                    ...draft,
                    rarity: rar,
                    ...(rar === 'heirloom' ? { isHeirloom: true } : {}),
                  });
                }}
                className="w-full rounded border border-border-strong bg-surface px-2 py-1.5 font-semibold capitalize text-ink"
              >
                {RARITY_OPTIONS.map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Toggles + Charges */}
          <div className="flex flex-wrap items-center gap-4 rounded border border-border-subtle bg-elevated px-3 py-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-rarity-heirloom">
              <input
                type="checkbox"
                checked={heirloomMode}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setDraft({
                    ...draft,
                    isHeirloom: checked,
                    rarity: checked ? 'heirloom' : draft.rarity === 'heirloom' ? 'legendary' : draft.rarity,
                    category: checked ? 'heirloom' : draft.category === 'heirloom' ? 'weapon' : draft.category,
                    spiritPointsMax: checked ? (draft.spiritPointsMax ?? 3) : draft.spiritPointsMax,
                  });
                }}
                className="accent-accent"
              />
              <span>WoW Heirloom (Evolving)</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-ink">
              <input
                type="checkbox"
                checked={draft.equipped}
                onChange={(e) => setDraft({ ...draft, equipped: e.target.checked })}
                className="accent-accent"
              />
              <span>Equipped</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-ink">
              <input
                type="checkbox"
                checked={draft.requiresAttunement}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    requiresAttunement: e.target.checked,
                    attuned: e.target.checked ? draft.attuned : false,
                  })
                }
                className="accent-accent"
              />
              <span>Requires Attunement</span>
            </label>
            {draft.requiresAttunement && (
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={draft.attuned}
                  onChange={(e) => setDraft({ ...draft, attuned: e.target.checked })}
                  className="accent-accent"
                />
                <span>Currently Attuned</span>
              </label>
            )}
            <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-ink">
              <input
                type="checkbox"
                checked={hasCharges}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setHasCharges(checked);
                  if (checked && !draft.charges) {
                    setDraft({
                      ...draft,
                      charges: { current: 6, max: 6, rechargeRule: 'dawn' },
                    });
                  }
                }}
                className="accent-accent"
              />
              <span>Has Charges</span>
            </label>
            <div className="ml-auto flex items-center gap-1.5">
              <span className="text-[10px] font-bold uppercase text-ink-muted">Weight (lb):</span>
              <input
                type="number"
                min={0}
                step="0.5"
                value={draft.weightLb}
                onChange={(e) => setDraft({ ...draft, weightLb: Math.max(0, Number(e.target.value) || 0) })}
                className="w-16 rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-center font-bold text-ink"
              />
            </div>
          </div>

          {hasCharges && draft.charges && (
            <div className="grid grid-cols-3 gap-2 rounded border border-border-subtle bg-surface p-2.5">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Current Charges</label>
                <input
                  type="number"
                  min={0}
                  max={draft.charges.max}
                  value={draft.charges.current}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      charges: { ...draft.charges!, current: Math.max(0, Number(e.target.value) || 0) },
                    })
                  }
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 font-bold text-ink"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Max Charges</label>
                <input
                  type="number"
                  min={1}
                  value={draft.charges.max}
                  onChange={(e) => {
                    const max = Math.max(1, Number(e.target.value) || 1);
                    setDraft({
                      ...draft,
                      charges: { ...draft.charges!, max, current: Math.min(draft.charges!.current, max) },
                    });
                  }}
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 font-bold text-ink"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Recharge Rule</label>
                <select
                  value={draft.charges.rechargeRule}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      charges: { ...draft.charges!, rechargeRule: e.target.value as 'short' | 'long' | 'dawn' | 'manual' },
                    })
                  }
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 font-semibold text-ink"
                >
                  <option value="dawn">At Dawn</option>
                  <option value="short">Short Rest</option>
                  <option value="long">Long Rest</option>
                  <option value="manual">Manual</option>
                </select>
              </div>
            </div>
          )}

          {/* Weapon / Armor stats */}
          {(draft.category === 'weapon' || draft.category === 'artifact' || draft.category === 'heirloom' || heirloomMode) && (
            <div className="grid grid-cols-1 gap-2 rounded border border-border-subtle bg-surface p-2.5 sm:grid-cols-4">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Damage Dice</label>
                <input
                  type="text"
                  value={draft.damageDice ?? ''}
                  onChange={(e) => setDraft({ ...draft, damageDice: e.target.value })}
                  placeholder="e.g. 2d6"
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 font-bold text-ink"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Damage Type</label>
                <input
                  type="text"
                  value={draft.damageType ?? ''}
                  onChange={(e) => setDraft({ ...draft, damageType: e.target.value })}
                  placeholder="slashing / radiant"
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-ink"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Range</label>
                <input
                  type="text"
                  value={draft.rangeLabel ?? ''}
                  onChange={(e) => setDraft({ ...draft, rangeLabel: e.target.value })}
                  placeholder="5 ft. or 80/320 ft."
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-ink"
                />
              </div>
              <label className="flex items-end gap-1.5 pb-1 font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={Boolean(draft.isFirearm)}
                  onChange={(e) => setDraft({ ...draft, isFirearm: e.target.checked })}
                  className="accent-accent"
                />
                <span>Firearm (No mod dmg)</span>
              </label>
            </div>
          )}

          {(draft.category === 'armor' || draft.category === 'shield') && (
            <div className="grid grid-cols-3 gap-2 rounded border border-border-subtle bg-surface p-2.5">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Base AC</label>
                <input
                  type="number"
                  value={draft.baseAc ?? 14}
                  onChange={(e) => setDraft({ ...draft, baseAc: Number(e.target.value) || 10 })}
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 font-bold text-ink"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Armor Class Type</label>
                <select
                  value={draft.armorType ?? (draft.category === 'shield' ? 'shield' : 'medium')}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      armorType: e.target.value as 'light' | 'medium' | 'heavy' | 'shield',
                    })
                  }
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-ink"
                >
                  <option value="light">Light</option>
                  <option value="medium">Medium</option>
                  <option value="heavy">Heavy</option>
                  <option value="shield">Shield (+AC)</option>
                </select>
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">DEX Cap (blank=none)</label>
                <input
                  type="number"
                  value={draft.dexCap === null || draft.dexCap === undefined ? '' : draft.dexCap}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      dexCap: e.target.value === '' ? null : Number(e.target.value),
                    })
                  }
                  placeholder="2 for Medium, 0 Heavy"
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-ink"
                />
              </div>
            </div>
          )}

          {/* WoW Heirloom Configuration (Spirit Points, Weapon Mastery, Upgrades, Artwork & Ancestral Lore) */}
          {heirloomMode && (
            <div className="space-y-3 rounded-lg border-2 border-rarity-heirloom-border bg-rarity-heirloom-soft/50 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rarity-heirloom-border/40 pb-2">
                <span className="font-sheet-serif text-xs font-bold uppercase tracking-wider text-rarity-heirloom">
                  WoW Heirloom Configuration
                </span>
                <span className="rounded border border-rarity-heirloom-border bg-surface px-2 py-0.5 text-xs font-bold text-rarity-heirloom">
                  Spirit Points: {spiritSpent} / {draft.spiritPointsMax ?? spiritSpent} SP
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <div>
                  <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Spirit Points Max</label>
                  <input
                    type="number"
                    min={0}
                    value={draft.spiritPointsMax ?? 3}
                    onChange={(e) => setDraft({ ...draft, spiritPointsMax: Math.max(0, Number(e.target.value) || 0) })}
                    className="w-full rounded border border-border-subtle bg-surface px-2 py-1 font-bold text-ink"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Weapon Properties</label>
                  <input
                    type="text"
                    value={draft.weaponProperties ?? ''}
                    onChange={(e) => setDraft({ ...draft, weaponProperties: e.target.value })}
                    placeholder="e.g. Versatile (1d8), Light, Finesse"
                    className="w-full rounded border border-border-subtle bg-surface px-2 py-1 text-ink"
                  />
                </div>
              </div>

              {/* Weapon Mastery */}
              <div className="grid grid-cols-1 gap-2 rounded border border-border-subtle bg-surface p-2.5 sm:grid-cols-4">
                <div>
                  <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Weapon Mastery</label>
                  <input
                    type="text"
                    value={draft.weaponMastery?.name ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        weaponMastery: { ...draft.weaponMastery, name: e.target.value },
                      })
                    }
                    placeholder="e.g. Topple, Graze, Vex"
                    className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 font-bold text-ink"
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Mastery Ability</label>
                  <select
                    value={draft.weaponMastery?.ability ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        weaponMastery: {
                          name: draft.weaponMastery?.name ?? '',
                          ...draft.weaponMastery,
                          ability: e.target.value ? (e.target.value as AbilityKey) : undefined,
                        },
                      })
                    }
                    className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-ink"
                  >
                    <option value="">Auto (STR/DEX)</option>
                    {ABILITIES.map((ab) => (
                      <option key={ab} value={ab}>{ab.toUpperCase()}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Save Ability</label>
                  <select
                    value={draft.weaponMastery?.saveAbility ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        weaponMastery: {
                          name: draft.weaponMastery?.name ?? '',
                          ...draft.weaponMastery,
                          saveAbility: e.target.value ? (e.target.value as AbilityKey) : undefined,
                        },
                      })
                    }
                    className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-ink"
                  >
                    <option value="">None</option>
                    {ABILITIES.map((ab) => (
                      <option key={ab} value={ab}>{ab.toUpperCase()} Save</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Mastery Notes</label>
                  <input
                    type="text"
                    value={draft.weaponMastery?.notes ?? ''}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        weaponMastery: {
                          name: draft.weaponMastery?.name ?? '',
                          ...draft.weaponMastery,
                          notes: e.target.value,
                        },
                      })
                    }
                    placeholder="Prone on failed save"
                    className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-ink"
                  />
                </div>
              </div>

              {/* Heirloom Upgrades Builder */}
              <div className="space-y-2 rounded border border-border-subtle bg-surface p-2.5">
                <div className="text-[10px] font-bold uppercase text-ink-muted">
                  Heirloom Upgrades ({(draft.upgrades ?? []).length})
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-[1.4fr_65px_65px_auto_70px_95px]">
                  <input
                    type="text"
                    value={upName}
                    onChange={(e) => setUpName(e.target.value)}
                    placeholder="Upgrade name..."
                    className="rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px] text-ink"
                  />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={upLevel}
                    onChange={(e) => setUpLevel(e.target.value)}
                    placeholder="Lv"
                    title="Unlock Level"
                    className="rounded border border-border-subtle bg-canvas px-1.5 py-1 text-center text-[11px] text-ink"
                  />
                  <input
                    type="number"
                    min={0}
                    value={upSpiritCost}
                    onChange={(e) => setUpSpiritCost(e.target.value)}
                    placeholder="SP"
                    title="Spirit Point Cost"
                    className="rounded border border-border-subtle bg-canvas px-1.5 py-1 text-center text-[11px] font-bold text-ink"
                  />
                  <label className="inline-flex items-center gap-1 px-1 text-[11px] font-semibold text-ink">
                    <input
                      type="checkbox"
                      checked={upLimited}
                      onChange={(e) => setUpLimited(e.target.checked)}
                      className="accent-accent"
                    />
                    <span>Limited</span>
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={upMaxUses}
                    onChange={(e) => setUpMaxUses(e.target.value)}
                    placeholder="Uses"
                    title="Optional Max Uses"
                    className="rounded border border-border-subtle bg-canvas px-1.5 py-1 text-center text-[11px] text-ink"
                  />
                  <select
                    value={upRecharge}
                    onChange={(e) => setUpRecharge(e.target.value as 'none' | 'short' | 'long' | 'dawn')}
                    className="rounded border border-border-subtle bg-canvas px-1.5 py-1 text-[11px] text-ink"
                  >
                    <option value="short">Short Rest</option>
                    <option value="long">Long Rest</option>
                    <option value="dawn">Dawn</option>
                    <option value="none">None/Manual</option>
                  </select>
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={upDesc}
                    onChange={(e) => setUpDesc(e.target.value)}
                    placeholder="Upgrade effect description..."
                    className="flex-1 rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px] text-ink"
                  />
                  <button
                    type="button"
                    onClick={addHeirloomUpgrade}
                    className="wow-btn-secondary rounded px-2.5 py-1 text-[11px] font-bold"
                  >
                    + Add Upgrade
                  </button>
                </div>
                {(draft.upgrades ?? []).map((u) => (
                  <div key={u.id} className="flex items-center justify-between gap-2 rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px]">
                    <div className="min-w-0">
                      <span className="font-bold text-ink">{u.name}</span>{' '}
                      <span className="font-semibold text-rarity-heirloom">({u.spiritCost} SP)</span>
                      {typeof u.level === 'number' && <span className="text-ink-muted"> · Lv.{u.level}</span>}
                      {u.limited && <span className="text-warning"> · Limited</span>}
                      {typeof u.maxUses === 'number' && (
                        <span className="text-ink-muted"> · {u.maxUses}/{u.recharge ?? 'none'}</span>
                      )}
                      {u.description && <div className="truncate text-ink-secondary">{u.description}</div>}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({ ...p, upgrades: (p.upgrades ?? []).filter((x) => x.id !== u.id) }))
                      }
                      className="text-danger"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Weapon Artwork Upload + Ancestral Lore */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="space-y-1.5 rounded border border-border-subtle bg-surface p-2.5">
                  <div className="text-[10px] font-bold uppercase text-ink-muted">Weapon Artwork (max 512px)</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => artworkInputRef.current?.click()}
                      className="wow-btn-secondary inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-bold"
                    >
                      <ImagePlus className="h-3.5 w-3.5" /> Upload Artwork
                    </button>
                    {draft.artworkDataUrl && (
                      <button
                        type="button"
                        onClick={() => setDraft({ ...draft, artworkDataUrl: undefined })}
                        className="text-[11px] font-semibold text-danger hover:underline"
                      >
                        Clear
                      </button>
                    )}
                    <input
                      ref={artworkInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        setArtError(null);
                        void compressImageFile(file, { maxDimension: 512, quality: 0.82 })
                          .then((dataUrl) => setDraft((p) => ({ ...p, artworkDataUrl: dataUrl })))
                          .catch((err) => setArtError(err instanceof Error ? err.message : 'Failed to load artwork.'));
                      }}
                    />
                  </div>
                  {artError && <p className="text-[11px] text-danger">{artError}</p>}
                  {draft.artworkDataUrl && (
                    <img src={draft.artworkDataUrl} alt="Heirloom artwork preview" className="max-h-24 rounded border border-border-subtle object-contain" />
                  )}
                </div>

                <div>
                  <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">
                    Ancestral Lore (Back of Card)
                  </label>
                  <textarea
                    rows={4}
                    value={draft.ancestralLore ?? ''}
                    onChange={(e) => setDraft({ ...draft, ancestralLore: e.target.value })}
                    placeholder="Multi-paragraph heirloom history & chronicle..."
                    className="w-full rounded border border-border-subtle bg-surface p-2 text-xs text-ink"
                  />
                </div>
              </div>
            </div>
          )}

          {/* CustomModifiers */}
          <ModifierListBuilder
            modifiers={draft.modifiers}
            defaultSourceLabel={draft.name || 'Custom Item'}
            onChange={(mods) => setDraft({ ...draft, modifiers: mods })}
          />

          {/* Granted Spells */}
          <div className="space-y-2 rounded-lg border border-border-subtle bg-elevated p-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
              Granted Spells (Synced Live to Page 3: Powers)
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <select
                value={pickSpellId}
                onChange={(e) => setPickSpellId(e.target.value)}
                className="flex-1 rounded border border-border-subtle bg-surface px-2 py-1 text-xs text-ink"
              >
                {SPELLS_DATA.map((s) => (
                  <option key={s.id} value={s.id}>{s.name} (Lv.{s.level})</option>
                ))}
              </select>
              <button
                type="button"
                onClick={addGrantedSrdSpell}
                className="wow-btn-primary inline-flex items-center gap-1 rounded px-2.5 py-1 text-[11px] font-bold"
              >
                <Plus className="h-3 w-3" /> Grant Compendium Spell
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 rounded border border-border-subtle bg-surface p-2 sm:grid-cols-4">
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Uses / Rest</label>
                <input
                  type="number"
                  min={1}
                  value={gsUsesMax}
                  onChange={(e) => setGsUsesMax(e.target.value)}
                  placeholder="1"
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-0.5 text-[11px] text-ink"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Recharge</label>
                <select
                  value={gsRecharge}
                  onChange={(e) => setGsRecharge(e.target.value as 'short' | 'long' | 'dawn')}
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-0.5 text-[11px] text-ink"
                >
                  <option value="long">Long Rest</option>
                  <option value="short">Short Rest</option>
                  <option value="dawn">Dawn</option>
                </select>
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Fixed Attack (Opt)</label>
                <input
                  type="number"
                  value={gsFixedAtk}
                  onChange={(e) => setGsFixedAtk(e.target.value)}
                  placeholder="e.g. 4"
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-0.5 text-[11px] text-ink"
                />
              </div>
              <div>
                <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Fixed Save DC (Opt)</label>
                <input
                  type="number"
                  value={gsFixedDc}
                  onChange={(e) => setGsFixedDc(e.target.value)}
                  placeholder="e.g. 12"
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-0.5 text-[11px] text-ink"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-1.5 rounded border border-border-subtle bg-surface p-2 sm:grid-cols-[1.2fr_65px_100px_1.4fr_auto]">
              <input
                type="text"
                value={inlineSpellName}
                onChange={(e) => setInlineSpellName(e.target.value)}
                placeholder="Or inline custom spell name..."
                className="rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px]"
              />
              <input
                type="number"
                min={0}
                max={9}
                value={inlineSpellLvl}
                onChange={(e) => setInlineSpellLvl(Math.max(0, Math.min(9, Number(e.target.value) || 0)))}
                className="rounded border border-border-subtle bg-canvas px-1.5 py-1 text-center text-[11px]"
                title="Spell Level"
              />
              <input
                type="text"
                value={inlineSpellDmg}
                onChange={(e) => setInlineSpellDmg(e.target.value)}
                placeholder="3d8 Radiant"
                className="rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px]"
              />
              <input
                type="text"
                value={inlineSpellDesc}
                onChange={(e) => setInlineSpellDesc(e.target.value)}
                placeholder="Effect description..."
                className="rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px]"
              />
              <button
                type="button"
                onClick={addInlineCustomSpell}
                className="rounded border border-border-strong bg-elevated px-2 py-1 text-[10px] font-bold text-ink"
              >
                + Inline
              </button>
            </div>

            {(draft.grantedSpells ?? []).length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {(draft.grantedSpells ?? []).map((gs) => {
                  const sName =
                    gs.customSpell?.name ??
                    SPELLS_DATA.find((s) => s.id === gs.spellId)?.name ??
                    'Spell';
                  return (
                    <span
                      key={gs.id}
                      className="inline-flex items-center gap-1 rounded border border-border-strong bg-surface px-2 py-0.5 text-[11px] font-semibold text-ink"
                    >
                      {sName} (
                      {gs.chargeCost
                        ? `${gs.chargeCost} chg`
                        : `${gs.usesMax ?? 1}/${gs.recharge ?? 'long'}`}
                      {typeof gs.fixedAttackBonus === 'number' ? ` · Atk ${gs.fixedAttackBonus >= 0 ? `+${gs.fixedAttackBonus}` : gs.fixedAttackBonus}` : ''}
                      {typeof gs.fixedSaveDc === 'number' ? ` · DC ${gs.fixedSaveDc}` : ''})
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((p) => ({
                            ...p,
                            grantedSpells: (p.grantedSpells ?? []).filter((x) => x.id !== gs.id),
                          }))
                        }
                        className="text-danger"
                      >
                        ×
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Special Abilities & Artifact Traits */}
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="space-y-1.5 rounded border border-border-subtle bg-surface p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-muted">Special Abilities</div>
              <input
                type="text"
                value={abilityName}
                onChange={(e) => setAbilityName(e.target.value)}
                placeholder="Ability name..."
                className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px]"
              />
              <div className="flex gap-1">
                <input
                  type="text"
                  value={abilityDesc}
                  onChange={(e) => setAbilityDesc(e.target.value)}
                  placeholder="Effect text..."
                  className="flex-1 rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!abilityName.trim()) return;
                    setDraft((p) => ({
                      ...p,
                      specialAbilities: [
                        ...(p.specialAbilities ?? []),
                        { id: `sa_${Date.now()}`, name: abilityName.trim(), description: abilityDesc.trim() },
                      ],
                    }));
                    setAbilityName('');
                    setAbilityDesc('');
                  }}
                  className="rounded bg-accent px-2 py-1 text-[10px] font-bold text-on-accent"
                >
                  + Add
                </button>
              </div>
              {(draft.specialAbilities ?? []).map((sa) => (
                <div key={sa.id} className="flex items-center justify-between text-[11px]">
                  <span className="truncate font-semibold text-ink">{sa.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        specialAbilities: (p.specialAbilities ?? []).filter((x) => x.id !== sa.id),
                      }))
                    }
                    className="text-danger"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 rounded border border-border-subtle bg-surface p-2.5">
              <div className="text-[10px] font-bold uppercase text-ink-muted">Unlockable Artifact Traits / Relics</div>
              <input
                type="text"
                value={traitName}
                onChange={(e) => setTraitName(e.target.value)}
                placeholder="Artifact Relic / Trait title..."
                className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px]"
              />
              <div className="flex gap-1">
                <input
                  type="text"
                  value={traitDesc}
                  onChange={(e) => setTraitDesc(e.target.value)}
                  placeholder="Trait effect..."
                  className="flex-1 rounded border border-border-subtle bg-canvas px-2 py-1 text-[11px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!traitName.trim()) return;
                    const entry: ArtifactTraitEntry = {
                      id: `at_${Date.now()}`,
                      name: traitName.trim(),
                      description: traitDesc.trim(),
                      unlocked: true,
                    };
                    setDraft((p) => ({
                      ...p,
                      artifactTraits: [...(p.artifactTraits ?? []), entry],
                    }));
                    setTraitName('');
                    setTraitDesc('');
                  }}
                  className="rounded bg-accent px-2 py-1 text-[10px] font-bold text-on-accent"
                >
                  + Add
                </button>
              </div>
              {(draft.artifactTraits ?? []).map((tr) => (
                <div key={tr.id} className="flex items-center justify-between text-[11px]">
                  <span className="truncate font-semibold text-ink">{tr.name}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((p) => ({
                        ...p,
                        artifactTraits: (p.artifactTraits ?? []).filter((x) => x.id !== tr.id),
                      }))
                    }
                    className="text-danger"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Lore & Description */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Mechanical Description</label>
              <textarea
                rows={3}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
                placeholder="Describe passive effects, combat triggers, or history..."
                className="w-full rounded border border-border-subtle bg-surface p-2 text-xs text-ink"
              />
            </div>
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Flavor / Lore Text (Italic)</label>
              <textarea
                rows={3}
                value={draft.loreText ?? ''}
                onChange={(e) => setDraft({ ...draft, loreText: e.target.value })}
                placeholder='"Blade of the Scarlet Highlord..."'
                className="w-full rounded border border-border-subtle bg-surface p-2 text-xs italic text-ink"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-elevated px-5 py-3">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-ink">
            <input
              type="checkbox"
              checked={saveToHomebrew}
              onChange={(e) => setSaveToHomebrew(e.target.checked)}
              className="accent-accent"
            />
            <span>Save to Campaign Homebrew Library (shared across all profiles)</span>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="wow-btn-secondary rounded px-3 py-1.5 text-xs font-bold"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSubmit}
              className="wow-btn-primary inline-flex items-center gap-1.5 rounded px-4 py-1.5 text-xs font-bold"
            >
              <Sparkles className="h-3.5 w-3.5" /> Save Gear
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
