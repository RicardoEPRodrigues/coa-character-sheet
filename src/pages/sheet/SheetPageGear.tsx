import { useMemo, useState } from 'react';
import {
  Backpack,
  ChevronDown,
  Crosshair,
  Edit3,
  FlaskConical,
  Gem,
  Link2,
  Plus,
  RotateCw,
  Shield,
  ShieldHalf,
  Sparkles,
  Sun,
  Sword,
  Trash2,
  Wand2,
  Wrench,
  X,
  type LucideIcon,
} from 'lucide-react';
import type { CharacterState, CustomItemEntry, DerivedCharacterStats, ItemRarity } from '../../types/index.js';
import {
  applyDawnRecharge,
  computeHeirloomSpiritSpent,
  computeWeaponMasteryDc,
  getItemById,
  ITEMS_DATA,
  lookupRuleEntry,
} from '../../engine/index.js';
import { useHomebrewStore } from '../../store/useHomebrewStore.js';
import {
  formatSigned,
  getMaxCarryCapacityLb,
  isHeirloomItem,
  rarityBorderClass,
  rarityTextClass,
} from '../../components/shared/sheetUtils.js';
import { RuleTrigger } from '../../components/compendium/RuleTooltip.js';
import { CustomItemModal } from '../../components/homebrew/CustomItemModal.js';
import { HeirloomCardModal } from '../../components/homebrew/HeirloomCardModal.js';
import { GrimoireSectionHeader, SheetPaperFrame } from '../../components/sheet/SheetOrnaments.js';

type UpdateFn = (updater: (prev: CharacterState) => CharacterState) => void;

const CATEGORY_ICON: Record<string, LucideIcon> = {
  weapon: Sword,
  armor: ShieldHalf,
  shield: Shield,
  ammunition: Crosshair,
  tool: Wrench,
  consumable: FlaskConical,
  wondrous: Sparkles,
  artifact: Gem,
  heirloom: Sword,
  gear: Backpack,
};

const CATEGORY_ORDER = ['weapon', 'heirloom', 'armor', 'shield', 'artifact', 'wondrous', 'ammunition', 'tool', 'consumable', 'gear'];

type EquippedTile = {
  key: string;
  name: string;
  slot: string;
  detail: string;
  category: string;
  rarity?: ItemRarity;
  onUnequip: () => void;
  onOpen?: () => void;
};

function rarityStrokeClass(rarity?: ItemRarity): string {
  return rarity ? `${rarityBorderClass(rarity)} ${rarityTextClass(rarity)}` : 'border-border-strong text-text';
}

function updateCustomItem(onUpdate: UpdateFn, id: string, patch: (item: CustomItemEntry) => CustomItemEntry) {
  onUpdate((prev) => ({
    ...prev,
    customItems: (prev.customItems ?? []).map((x) => (x.id === id ? patch(x) : x)),
  }));
}

export function SheetPageGear({
  character,
  derived,
  onUpdate,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: UpdateFn;
}) {
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemModalAsHeirloom, setItemModalAsHeirloom] = useState(false);
  const [editingItem, setEditingItem] = useState<CustomItemEntry | null>(null);
  const [viewHeirloomId, setViewHeirloomId] = useState<string | null>(null);
  const [packDraft, setPackDraft] = useState('');
  const [sortMode, setSortMode] = useState<'type' | 'name'>('type');

  const upsertHomebrewItem = useHomebrewStore((s) => s.upsertItem);
  const customItems = character.customItems ?? [];

  const stdWeight = character.inventory.reduce((sum, entry) => {
    const item = getItemById(entry.itemId);
    return sum + (item?.weightLb ?? 1) * entry.quantity;
  }, 0);
  const customWeight = customItems.reduce((sum, item) => sum + item.weightLb * item.quantity, 0);
  const totalWeightLb = Math.round((stdWeight + customWeight) * 10) / 10;
  const maxCarryLb = getMaxCarryCapacityLb(character, derived.abilities.str);
  const encumberedAt = Math.round((maxCarryLb * 2) / 3);
  const carryPct = Math.max(0, Math.min(100, (totalWeightLb / Math.max(1, maxCarryLb)) * 100));

  const openNewItem = (heirloom: boolean) => {
    setEditingItem(null);
    setItemModalAsHeirloom(heirloom);
    setItemModalOpen(true);
  };
  const openEditItem = (item: CustomItemEntry) => {
    setEditingItem(item);
    setItemModalAsHeirloom(isHeirloomItem(item));
    setItemModalOpen(true);
  };

  const equippedTiles = useMemo<EquippedTile[]>(() => {
    const tiles: EquippedTile[] = [
      ...customItems
        .filter((ci) => ci.equipped)
        .map((ci) => ({
          key: `custom-${ci.id}`,
          name: ci.quantity > 1 ? `${ci.name} ×${ci.quantity}` : ci.name,
          slot: [isHeirloomItem(ci) ? 'heirloom' : ci.category, ci.attuned ? 'attuned' : null].filter(Boolean).join(' · '),
          detail:
            [
              ci.damageDice ? `${ci.damageDice}${ci.damageType ? ` ${ci.damageType.toLowerCase()}` : ''}` : null,
              typeof ci.baseAc === 'number' ? `AC ${ci.baseAc}` : null,
              ci.weaponMastery?.name?.trim() || null,
            ]
              .filter(Boolean)
              .join(' · ') || '—',
          category: isHeirloomItem(ci) ? 'heirloom' : ci.category,
          rarity: ci.rarity,
          onUnequip: () => updateCustomItem(onUpdate, ci.id, (x) => ({ ...x, equipped: false })),
          onOpen: () => (isHeirloomItem(ci) ? setViewHeirloomId(ci.id) : openEditItem(ci)),
        })),
      ...character.inventory
        .filter((entry) => entry.equipped)
        .map((entry) => {
          const item = getItemById(entry.itemId);
          const category = item?.category ?? 'gear';
          return {
            key: `std-${entry.instanceId}`,
            name: `${entry.customName ?? item?.name ?? entry.itemId}${entry.quantity > 1 ? ` ×${entry.quantity}` : ''}`,
            slot: [item?.armorType ? `${category} · ${item.armorType}` : category, entry.attuned ? 'attuned' : null]
              .filter(Boolean)
              .join(' · '),
            detail:
              [
                item?.damageDice ? `${item.damageDice}${item.damageType ? ` ${item.damageType}` : ''}` : null,
                typeof item?.baseAc === 'number' ? `AC ${item.baseAc}` : null,
              ]
                .filter(Boolean)
                .join(' · ') || '—',
            category,
            onUnequip: () =>
              onUpdate((prev) => ({
                ...prev,
                inventory: prev.inventory.map((x) => (x.instanceId === entry.instanceId ? { ...x, equipped: false } : x)),
              })),
          };
        }),
    ];
    return tiles.sort((a, b) =>
      sortMode === 'name'
        ? a.name.localeCompare(b.name)
        : CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category) || a.name.localeCompare(b.name)
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [character.inventory, customItems, sortMode]);

  const hasDawnItems = customItems.some(
    (ci) =>
      ci.charges?.rechargeRule === 'dawn' ||
      ci.grantedSpells?.some((gs) => gs.recharge === 'dawn') ||
      ci.upgrades?.some((u) => u.recharge === 'dawn')
  );

  const handleSaveCustomItem = (item: CustomItemEntry, saveToHb: boolean) => {
    if (saveToHb) void upsertHomebrewItem(item);
    onUpdate((prev) => {
      const list = prev.customItems ?? [];
      const exists = list.some((x) => x.id === item.id);
      return { ...prev, customItems: exists ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list] };
    });
  };

  const addPackItem = () => {
    const name = packDraft.trim();
    if (!name) return;
    const std = ITEMS_DATA.find((i) => i.name.toLowerCase() === name.toLowerCase());
    onUpdate((prev) => ({
      ...prev,
      inventory: [
        ...prev.inventory,
        std
          ? {
              instanceId: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              itemId: std.id,
              quantity: 1,
              equipped: false,
            }
          : { instanceId: `cust-${Date.now()}`, itemId: 'ammo_pouch', customName: name, quantity: 1, equipped: false },
      ],
    }));
    setPackDraft('');
  };

  const heirlooms = customItems.filter((i) => isHeirloomItem(i));
  const magicItems = customItems.filter((i) => !isHeirloomItem(i));
  const relics = customItems.flatMap((item) => (item.artifactTraits ?? []).map((tr) => ({ item, tr })));

  return (
    <SheetPaperFrame
      modals={
        <>
          <CustomItemModal
            open={itemModalOpen}
            initialItem={editingItem}
            initialHeirloom={itemModalAsHeirloom}
            onClose={() => setItemModalOpen(false)}
            onSave={handleSaveCustomItem}
          />
          <HeirloomCardModal
            open={Boolean(viewHeirloomId)}
            item={customItems.find((x) => x.id === viewHeirloomId) ?? null}
            derived={derived}
            derivedAttack={derived.weaponAttacks.find((w) => w.itemId === viewHeirloomId)}
            onClose={() => setViewHeirloomId(null)}
            onUpdateUpgradeUses={(itemId, upgradeId, nextUses) =>
              updateCustomItem(onUpdate, itemId, (ci) => ({
                ...ci,
                upgrades: ci.upgrades?.map((u) => (u.id === upgradeId ? { ...u, currentUses: nextUses } : u)),
              }))
            }
            onUpdateGrantedSpellUses={(itemId, gsId, nextUses) =>
              updateCustomItem(onUpdate, itemId, (ci) => ({
                ...ci,
                grantedSpells: ci.grantedSpells?.map((gs) => (gs.id === gsId ? { ...gs, usesRemaining: nextUses } : gs)),
              }))
            }
          />
        </>
      }
    >
      <div className="sheet-cols-2">
        {/* ------------------------------------------------ Main column */}
        <div className="sheet-col">
          <section className="space-y-3.5">
            <GrimoireSectionHeader
              title={`Equipped · ${equippedTiles.length}`}
              rightSlot={
                <>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs ${
                      derived.attunedCount > derived.attunedMax ? 'border-danger text-danger' : 'border-border text-text-muted'
                    }`}
                    title="Attunement slots"
                  >
                    <Link2 className="h-3 w-3" />
                    Attuned {derived.attunedCount} / {derived.attunedMax}
                  </span>
                  <label className="relative inline-flex items-center">
                    <span className="sr-only">Sort equipped items</span>
                    <select
                      value={sortMode}
                      onChange={(e) => setSortMode(e.target.value as 'type' | 'name')}
                      className="no-print h-7 appearance-none rounded-full border border-border bg-transparent pl-2.5 pr-7 text-xs text-text-muted"
                    >
                      <option value="type">By type</option>
                      <option value="name">By name</option>
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-2 h-3 w-3 text-text-muted" />
                  </label>
                </>
              }
            />
            {equippedTiles.length === 0 ? (
              <p className="text-[13px] text-text-muted">Nothing equipped. Equip items from your backpack below.</p>
            ) : (
              <div className="gear-equipped-grid">
                {equippedTiles.map((tile) => {
                  const Icon = CATEGORY_ICON[tile.category] ?? Backpack;
                  return (
                    <div key={tile.key} className="group sheet-card relative flex min-w-0 items-center gap-3 px-2.5 py-2.5">
                      <span
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-[1.5px] ${rarityStrokeClass(tile.rarity)}`}
                      >
                        <Icon className="h-[18px] w-[18px]" />
                      </span>
                      <button
                        type="button"
                        onClick={tile.onOpen}
                        disabled={!tile.onOpen}
                        className="min-w-0 flex-1 text-left disabled:cursor-default"
                      >
                        <span className="block truncate text-[9px] font-semibold uppercase tracking-[0.15em] text-text-muted">
                          {tile.slot}
                        </span>
                        <span className={`block truncate text-[13px] font-semibold ${tile.rarity ? rarityTextClass(tile.rarity) : 'text-text'}`}>
                          {tile.name}
                        </span>
                        <span className="block truncate text-[11px] text-text-muted">{tile.detail}</span>
                      </button>
                      <button
                        type="button"
                        onClick={tile.onUnequip}
                        aria-label={`Unequip ${tile.name}`}
                        title="Unequip"
                        className="no-print absolute right-1.5 top-1.5 hidden rounded p-0.5 text-text-muted hover:text-text group-hover:block"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Backpack & Standard Gear" />
            <div className="overflow-x-auto rounded-md border border-border">
              <table className="w-full min-w-[560px] text-left text-[13px]">
                <thead>
                  <tr className="bg-surface-2">
                    <th className="tile-label px-3.5 py-2.5">Item</th>
                    <th className="tile-label px-3.5 py-2.5">Type</th>
                    <th className="tile-label w-20 px-3.5 py-2.5">Qty</th>
                    <th className="tile-label w-24 px-3.5 py-2.5">Weight</th>
                    <th className="w-36 px-3.5 py-2.5">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {character.inventory.map((entry, idx) => {
                    const item = getItemById(entry.itemId);
                    const label = entry.customName ?? item?.name ?? entry.itemId;
                    const category = entry.customName ? 'gear' : item?.category ?? 'gear';
                    const Icon = CATEGORY_ICON[category] ?? Backpack;
                    const weight = entry.customName ? null : item?.weightLb;
                    return (
                      <tr key={entry.instanceId} className={`border-t border-border ${idx % 2 === 0 ? 'bg-surface' : ''}`}>
                        <td className="px-3.5 py-2">
                          <span className="flex min-w-0 items-center gap-2.5">
                            <Icon className="h-4 w-4 shrink-0 text-text-muted" />
                            <RuleTrigger entry={lookupRuleEntry('item', entry.itemId)} className="min-w-0">
                              <span className="block truncate text-text hover:text-accent-text">{label}</span>
                            </RuleTrigger>
                          </span>
                        </td>
                        <td className="px-3.5 py-2 capitalize text-text">{item?.subcategory ?? category}</td>
                        <td className="px-3.5 py-2">
                          <input
                            type="number"
                            min={1}
                            aria-label={`${label} quantity`}
                            value={entry.quantity}
                            onChange={(e) => {
                              const q = Math.max(1, Number(e.target.value) || 1);
                              onUpdate((prev) => ({
                                ...prev,
                                inventory: prev.inventory.map((x) => (x.instanceId === entry.instanceId ? { ...x, quantity: q } : x)),
                              }));
                            }}
                            className="stat-number-input bare-input w-12 px-1 text-text"
                          />
                        </td>
                        <td className="px-3.5 py-2 text-text">{weight != null ? `${weight * entry.quantity} lb` : '—'}</td>
                        <td className="px-3.5 py-2">
                          <span className="no-print flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                onUpdate((prev) => ({
                                  ...prev,
                                  inventory: prev.inventory.map((x) =>
                                    x.instanceId === entry.instanceId ? { ...x, equipped: !x.equipped } : x
                                  ),
                                }))
                              }
                              aria-pressed={entry.equipped}
                              className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${
                                entry.equipped ? 'bg-accent-soft text-accent-text' : 'text-text-muted hover:text-text'
                              }`}
                            >
                              {entry.equipped ? 'Equipped' : 'Equip'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdate((prev) => ({
                                  ...prev,
                                  inventory: prev.inventory.map((x) =>
                                    x.instanceId === entry.instanceId ? { ...x, attuned: !x.attuned } : x
                                  ),
                                }))
                              }
                              aria-pressed={Boolean(entry.attuned)}
                              aria-label={`Attune ${label}`}
                              title={entry.attuned ? 'Attuned' : 'Attune'}
                              className={`rounded p-1 ${entry.attuned ? 'text-accent-text' : 'text-text-muted hover:text-text'}`}
                            >
                              <Link2 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                onUpdate((prev) => ({
                                  ...prev,
                                  inventory: prev.inventory.filter((x) => x.instanceId !== entry.instanceId),
                                }))
                              }
                              aria-label={`Delete ${label}`}
                              className="rounded p-1 text-text-muted hover:text-danger"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                  {character.inventory.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-3.5 py-3 text-text-muted">
                        Your pack is empty.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
              <div className="no-print flex flex-wrap items-center gap-2 border-t border-border p-2.5">
                <input
                  type="text"
                  list="hoa-std-items"
                  value={packDraft}
                  onChange={(e) => setPackDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') addPackItem();
                  }}
                  placeholder="Add pack item or consumable (e.g. Healing Potion)…"
                  aria-label="Add pack item"
                  className="wow-input h-9 min-w-48 flex-1 px-3 text-[13px]"
                />
                <datalist id="hoa-std-items">
                  {ITEMS_DATA.map((i) => (
                    <option key={i.id} value={i.name} />
                  ))}
                </datalist>
                <button type="button" onClick={addPackItem} className="wow-btn-primary h-9 text-[13px]">
                  <Plus className="h-3.5 w-3.5" /> Add
                </button>
                <button type="button" onClick={() => openNewItem(false)} className="wow-btn-secondary h-9 text-[13px]">
                  <Wand2 className="h-3.5 w-3.5" /> Custom item
                </button>
              </div>
            </div>
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader
              title={`Magic Items & Artifacts · ${magicItems.length}`}
              rightSlot={
                hasDawnItems ? (
                  <button
                    type="button"
                    onClick={() => onUpdate((prev) => applyDawnRecharge(prev))}
                    className="no-print inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
                  >
                    <Sun className="h-3 w-3" /> Dawn recharge
                  </button>
                ) : undefined
              }
            />
            {magicItems.length === 0 ? (
              <p className="text-[13px] text-text-muted">
                No magic items yet. Use <strong className="text-text">Custom item</strong> to create one, or add one from the Compendium.
              </p>
            ) : (
              <div className="sheet-gear-artifacts-grid">
                {magicItems.map((item) => (
                  <MagicItemCard
                    key={item.id}
                    item={item}
                    derived={derived}
                    onUpdate={onUpdate}
                    onEdit={() => openEditItem(item)}
                  />
                ))}
              </div>
            )}
          </section>
        </div>

        {/* ------------------------------------------------ Side column */}
        <div className="sheet-col">
          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Coinage" />
            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { key: 'gp', label: 'GP', name: 'Gold', dot: 'bg-coin-gold' },
                  { key: 'sp', label: 'SP', name: 'Silver', dot: 'bg-coin-silver' },
                  { key: 'cp', label: 'CP', name: 'Copper', dot: 'bg-coin-copper' },
                ] as const
              ).map((coin) => (
                <label key={coin.key} className="sheet-card flex items-center gap-2.5 px-3 py-2.5">
                  <span className={`h-5 w-5 shrink-0 rounded-full ${coin.dot}`} aria-hidden="true" />
                  <span className="min-w-0">
                    <input
                      type="number"
                      min={0}
                      aria-label={`${coin.name} (${coin.label})`}
                      value={character.currency[coin.key]}
                      onChange={(e) =>
                        onUpdate((prev) => ({
                          ...prev,
                          currency: { ...prev.currency, [coin.key]: Math.max(0, Number(e.target.value) || 0) },
                        }))
                      }
                      className="stat-number-input block w-full bg-transparent text-lg font-bold leading-tight text-text focus:outline-none"
                    />
                    <span className="block text-[10px] tracking-wider text-text-muted">{coin.label}</span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader title="Encumbrance" />
            <div className="sheet-card space-y-3 p-4">
              <div className="flex items-baseline gap-1.5">
                <span className={`text-[26px] font-bold leading-none ${totalWeightLb > maxCarryLb ? 'text-danger' : 'text-text'}`}>
                  {totalWeightLb}
                </span>
                <span className="text-[13px] text-text-muted">/ {maxCarryLb} lb carried</span>
              </div>
              <div className="relative h-2 rounded-full bg-hp-track">
                <div
                  className={`h-full rounded-full transition-all ${totalWeightLb > maxCarryLb ? 'bg-danger' : 'bg-accent'}`}
                  style={{ width: `${carryPct}%` }}
                />
                <span
                  className="absolute -top-0.5 h-3 w-0.5 rounded bg-warning"
                  style={{ left: `${(encumberedAt / Math.max(1, maxCarryLb)) * 100}%` }}
                  aria-hidden="true"
                />
              </div>
              <p className="text-[11px] text-text-muted">
                Strength {derived.abilities.str}
                {character.raceId === 'tauren' || character.featIds.includes('brawn') ? ' · powerful build' : ''} · push / drag /
                lift {maxCarryLb * 2} lb
              </p>
            </div>
          </section>

          <section className="space-y-3.5">
            <GrimoireSectionHeader
              title="Heirloom"
              rightSlot={
                <button
                  type="button"
                  onClick={() => openNewItem(true)}
                  aria-label="Create heirloom"
                  className="no-print inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
                >
                  <Plus className="h-3 w-3" /> New
                </button>
              }
            />
            {heirlooms.length === 0 ? (
              <p className="text-[13px] text-text-muted">No heirloom yet.</p>
            ) : (
              heirlooms.map((item) => (
                <HeirloomPanel
                  key={item.id}
                  item={item}
                  derived={derived}
                  onUpdate={onUpdate}
                  onOpenCard={() => setViewHeirloomId(item.id)}
                  onEdit={() => openEditItem(item)}
                />
              ))
            )}
          </section>

          {relics.length > 0 && (
            <section className="space-y-3.5">
              <GrimoireSectionHeader title="Artifact Relics & Traits" />
              <div className="space-y-3.5">
                {relics.map(({ item, tr }) => (
                  <button
                    key={`${item.id}-${tr.id}`}
                    type="button"
                    onClick={() =>
                      updateCustomItem(onUpdate, item.id, (x) => ({
                        ...x,
                        artifactTraits: x.artifactTraits?.map((t) => (t.id === tr.id ? { ...t, unlocked: !t.unlocked } : t)),
                      }))
                    }
                    aria-pressed={tr.unlocked}
                    title={tr.unlocked ? 'Unlocked (click to lock)' : 'Locked (click to unlock)'}
                    className={`flex w-full items-start gap-2.5 text-left ${tr.unlocked ? '' : 'opacity-55'}`}
                  >
                    <Gem className={`mt-0.5 h-4 w-4 shrink-0 ${rarityTextClass(item.rarity)}`} />
                    <span className="min-w-0">
                      <span className={`block text-[13px] font-semibold ${rarityTextClass(item.rarity)}`}>{tr.name}</span>
                      <span className="block text-xs text-text-muted">
                        {tr.description}
                        {tr.unlocked ? '' : ' · locked'}
                      </span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
    </SheetPaperFrame>
  );
}

function HeirloomPanel({
  item,
  derived,
  onUpdate,
  onOpenCard,
  onEdit,
}: {
  item: CustomItemEntry;
  derived: DerivedCharacterStats;
  onUpdate: UpdateFn;
  onOpenCard: () => void;
  onEdit: () => void;
}) {
  const spSpent = computeHeirloomSpiritSpent(item.upgrades);
  const spMax = Math.max(item.spiritPointsMax ?? spSpent, spSpent);
  const attack = derived.weaponAttacks.find((w) => w.itemId === item.id);
  const masteryDc =
    attack?.mastery?.dc ??
    (item.weaponMastery?.name?.trim()
      ? computeWeaponMasteryDc(derived.modifiers[item.weaponMastery.ability ?? 'str'], derived.proficiencyBonus)
      : undefined);
  const gs = item.grantedSpells?.[0];
  const spellAttack = gs?.fixedAttackBonus ?? derived.spellcasting.spellAttackBonus;
  const spellDc = gs?.fixedSaveDc ?? derived.spellcasting.spellSaveDc;

  return (
    <div className="space-y-4 rounded-md border-[1.5px] border-heirloom bg-surface p-4">
      <div className="flex items-center gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[1.5px] border-heirloom text-heirloom">
          <Sword className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="font-display text-[9px] font-bold uppercase tracking-[0.2em] text-heirloom">
            Heirloom · {item.category === 'heirloom' ? 'Weapon' : item.category}
          </div>
          <div className="truncate text-base font-bold text-heirloom">{item.name}</div>
        </div>
        <div className="no-print flex items-center gap-1.5">
          <button
            type="button"
            aria-pressed={item.equipped}
            onClick={() => updateCustomItem(onUpdate, item.id, (x) => ({ ...x, equipped: !x.equipped }))}
            className="rounded px-1.5 py-0.5 text-[11px] text-text-muted hover:text-text"
          >
            {item.equipped ? 'Equipped' : 'Stowed'}
          </button>
          <button type="button" onClick={onEdit} aria-label={`Edit ${item.name}`} className="rounded p-1 text-text-muted hover:text-text">
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${item.name}`}
            onClick={() => {
              if (window.confirm(`Delete ${item.name}?`)) {
                onUpdate((prev) => ({ ...prev, customItems: (prev.customItems ?? []).filter((x) => x.id !== item.id) }));
              }
            }}
            className="rounded p-1 text-text-muted hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenCard}
            aria-label={`View ${item.name} card`}
            className="inline-flex items-center gap-1.5 rounded-md border border-heirloom px-2.5 py-1 text-xs font-medium text-heirloom hover:bg-rarity-heirloom-soft"
          >
            <RotateCw className="h-3 w-3" /> Card
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-text-muted">Spirit Points</span>
        <span className="flex items-center gap-1" title={`${spSpent} / ${spMax} spent`}>
          {Array.from({ length: Math.min(12, spMax) }).map((_, i) => (
            <span
              key={i}
              className={`h-3.5 w-3.5 rounded-full border-[1.5px] border-heirloom ${i < spSpent ? 'bg-heirloom' : ''}`}
            />
          ))}
          {spMax === 0 && <span className="text-xs text-text-muted">—</span>}
        </span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {[
          { label: 'Mastery DC', value: masteryDc ?? '—' },
          { label: 'Spell attack', value: typeof spellAttack === 'number' ? formatSigned(spellAttack) : '—' },
          { label: 'Spell DC', value: spellDc ?? '—' },
        ].map((s) => (
          <div key={s.label} className="rounded-md bg-surface-2 px-2.5 py-2">
            <div className="text-[10px] text-text-muted">{s.label}</div>
            <div className="text-[15px] font-bold text-text">{s.value}</div>
          </div>
        ))}
      </div>

      {(item.upgrades ?? []).length > 0 && (
        <div>
          <div className="tile-label mb-1">Upgrades</div>
          {item.upgrades!.map((up) => {
            const maxU = up.maxUses ?? 0;
            const curU = typeof up.currentUses === 'number' ? Math.max(0, Math.min(maxU, up.currentUses)) : maxU;
            const unlocked = spSpent > 0;
            return (
              <div key={up.id} className="flex items-center gap-3 border-t border-border py-2.5 first:border-t-0">
                <div className="min-w-0 flex-1">
                  <div className={`text-[13px] font-semibold ${unlocked ? 'text-text' : 'text-text-muted'}`}>{up.name}</div>
                  <div className="text-[11px] text-text-muted">
                    {[up.description, `${up.spiritCost} SP`, up.limited ? 'limited' : null, up.recharge && up.recharge !== 'none' ? `${up.recharge} rest` : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
                {maxU > 0 && (
                  <span
                    className="flex items-center gap-1"
                    role="group"
                    aria-label={`${curU}/${maxU}${up.recharge && up.recharge !== 'none' ? ` (${up.recharge})` : ''}`}
                    title={`${curU}/${maxU} uses`}
                  >
                    {Array.from({ length: maxU }).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        aria-label={`Use ${up.name} ${idx + 1}`}
                        onClick={() =>
                          updateCustomItem(onUpdate, item.id, (x) => ({
                            ...x,
                            upgrades: x.upgrades?.map((u) =>
                              u.id === up.id ? { ...u, currentUses: idx + 1 === curU ? idx : idx + 1 } : u
                            ),
                          }))
                        }
                        className={`h-3 w-3 rounded-full border-[1.5px] border-heirloom ${idx < curU ? 'bg-heirloom' : ''}`}
                      />
                    ))}
                  </span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MagicItemCard({
  item,
  derived,
  onUpdate,
  onEdit,
}: {
  item: CustomItemEntry;
  derived: DerivedCharacterStats;
  onUpdate: UpdateFn;
  onEdit: () => void;
}) {
  const Icon = CATEGORY_ICON[item.category] ?? Sparkles;
  const derivedAtk = derived.weaponAttacks.find((w) => w.itemId === item.id);
  const masteryText =
    derivedAtk?.mastery?.formattedLabel ??
    (item.weaponMastery?.name?.trim()
      ? `${item.weaponMastery.name.trim()} · DC ${computeWeaponMasteryDc(
          derived.modifiers[item.weaponMastery.ability ?? 'str'],
          derived.proficiencyBonus
        )}`
      : null);

  return (
    <div className="sheet-card space-y-2.5 p-3.5">
      <div className="flex items-start gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-md border-[1.5px] ${rarityStrokeClass(item.rarity)}`}>
          <Icon className="h-[18px] w-[18px]" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="text-[9px] font-semibold uppercase tracking-[0.15em] text-text-muted">
            {item.rarity} · {item.category}
          </div>
          <div className={`truncate text-[13px] font-semibold ${rarityTextClass(item.rarity)}`}>{item.name}</div>
          <div className="text-[11px] text-text-muted">
            {[
              item.damageDice ? `${item.damageDice} ${item.damageType ?? ''}`.trim() : null,
              item.weaponProperties || null,
              typeof item.baseAc === 'number' ? `AC ${item.baseAc}` : null,
              `${item.weightLb} lb`,
              masteryText ? `Mastery: ${masteryText}` : null,
            ]
              .filter(Boolean)
              .join(' · ')}
          </div>
        </div>
      </div>

      <div className="no-print flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          aria-pressed={item.equipped}
          onClick={() => updateCustomItem(onUpdate, item.id, (x) => ({ ...x, equipped: !x.equipped }))}
          className={`rounded px-2 py-0.5 text-[11px] font-medium ${
            item.equipped ? 'bg-accent-soft text-accent-text' : 'border border-border text-text-muted hover:text-text'
          }`}
        >
          {item.equipped ? 'Equipped' : 'Stowed'}
        </button>
        {item.requiresAttunement && (
          <button
            type="button"
            aria-pressed={item.attuned}
            onClick={() => updateCustomItem(onUpdate, item.id, (x) => ({ ...x, attuned: !x.attuned }))}
            className={`rounded px-2 py-0.5 text-[11px] font-medium ${
              item.attuned ? 'bg-accent-soft text-accent-text' : 'border border-border text-text-muted hover:text-text'
            }`}
          >
            {item.attuned ? 'Attuned' : 'Attune'}
          </button>
        )}
        {item.charges && (
          <span className="flex items-center gap-1 text-[11px] text-text-muted">
            <button
              type="button"
              aria-label="Spend charge"
              onClick={() =>
                updateCustomItem(onUpdate, item.id, (x) =>
                  x.charges ? { ...x, charges: { ...x.charges, current: Math.max(0, x.charges.current - 1) } } : x
                )
              }
              className="h-5 w-5 rounded border border-border text-text hover:border-border-strong"
            >
              −
            </button>
            {item.charges.current}/{item.charges.max} charges · {item.charges.rechargeRule}
            <button
              type="button"
              aria-label="Restore charge"
              onClick={() =>
                updateCustomItem(onUpdate, item.id, (x) =>
                  x.charges
                    ? { ...x, charges: { ...x.charges, current: Math.min(x.charges.max, x.charges.current + 1) } }
                    : x
                )
              }
              className="h-5 w-5 rounded border border-border text-text hover:border-border-strong"
            >
              +
            </button>
          </span>
        )}
        <span className="ml-auto flex items-center gap-0.5">
          <button type="button" onClick={onEdit} aria-label={`Edit ${item.name}`} className="rounded p-1 text-text-muted hover:text-text">
            <Edit3 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            aria-label={`Delete ${item.name}`}
            onClick={() =>
              onUpdate((prev) => ({ ...prev, customItems: (prev.customItems ?? []).filter((x) => x.id !== item.id) }))
            }
            className="rounded p-1 text-text-muted hover:text-danger"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>

      {item.modifiers.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {item.modifiers.map((m) => (
            <span key={m.id} className="rounded-sm bg-surface-2 px-1.5 py-0.5 text-[11px] text-text-muted">
              {m.target}: {m.mode} {m.value} ({m.activeWhen})
            </span>
          ))}
        </div>
      )}

      {item.description && <p className="text-xs leading-relaxed text-text-muted">{item.description}</p>}
      {item.loreText && <p className="text-xs italic text-text-muted">“{item.loreText}”</p>}
    </div>
  );
}
