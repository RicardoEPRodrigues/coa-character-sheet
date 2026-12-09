import { useState } from 'react';
import { Edit3, Eye, Plus, Sparkles, Sun, Trash2 } from 'lucide-react';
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
import { getMaxCarryCapacityLb, isHeirloomItem, rarityBorderClass, rarityTextClass } from '../../components/shared/sheetUtils.js';
import { getRaceCrestRelPath } from '../../themes/assetResolver.js';
import { RuleTrigger } from '../../components/compendium/RuleTooltip.js';
import { CustomItemModal } from '../../components/homebrew/CustomItemModal.js';
import { HeirloomCardModal } from '../../components/homebrew/HeirloomCardModal.js';
import {GrimoireIcon, GrimoireSectionHeader, PageNameplate, SheetPaperFrame, WowIconSlot } from '../../components/sheet/SheetOrnaments.js';

export function SheetPageGear({
  character,
  derived,
  onUpdate,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: (updater: (prev: CharacterState) => CharacterState) => void;
}) {
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [itemModalAsHeirloom, setItemModalAsHeirloom] = useState(false);
  const [editingItem, setEditingItem] = useState<CustomItemEntry | null>(null);
  const [viewHeirloomId, setViewHeirloomId] = useState<string | null>(null);
  const [stdItemToAdd, setStdItemToAdd] = useState(ITEMS_DATA[0]?.id ?? 'chain_mail');
  const [customPackName, setCustomPackName] = useState('');

  const upsertHomebrewItem = useHomebrewStore((s) => s.upsertItem);

  const stdWeight = character.inventory.reduce((sum, entry) => {
    const item = getItemById(entry.itemId);
    return sum + (item?.weightLb ?? 1) * entry.quantity;
  }, 0);
  const customWeight = (character.customItems ?? []).reduce(
    (sum, item) => sum + item.weightLb * item.quantity,
    0
  );
  const totalWeightLb = Math.round((stdWeight + customWeight) * 10) / 10;
  const maxCarryLb = getMaxCarryCapacityLb(character, derived.abilities.str);
  const carryPct = Math.max(0, Math.min(100, Math.round((totalWeightLb / Math.max(1, maxCarryLb)) * 100)));

  const customItems = character.customItems ?? [];
  const equippedTiles: {
    key: string;
    name: string;
    detail: string;
    icon: 'swords' | 'shield' | 'gear' | 'star';
    rarity?: ItemRarity;
  }[] = [
    ...customItems
      .filter((ci) => ci.equipped)
      .map((ci) => ({
        key: `custom-${ci.id}`,
        name: ci.name,
        detail: [
          ci.category,
          ci.damageDice ? `${ci.damageDice}${ci.damageType ? ` ${ci.damageType}` : ''}` : null,
          ci.baseAc ? `AC ${ci.baseAc}` : null,
          ci.attuned ? 'attuned' : null,
        ]
          .filter(Boolean)
          .join(' · '),
        icon: (ci.category === 'weapon' ? 'swords' : ci.category === 'armor' || ci.category === 'shield' ? 'shield' : 'star') as
          | 'swords'
          | 'shield'
          | 'star',
        rarity: ci.rarity,
      })),
    ...character.inventory
      .filter((entry) => entry.equipped)
      .map((entry) => {
        const item = getItemById(entry.itemId);
        return {
          key: `std-${entry.instanceId}`,
          name: entry.customName ?? item?.name ?? entry.itemId,
          detail: [
            item?.armorType ? `${item.armorType} armor` : item?.category,
            item?.damageDice ? `${item.damageDice}${item.damageType ? ` ${item.damageType}` : ''}` : null,
            entry.quantity > 1 ? `×${entry.quantity}` : null,
          ]
            .filter(Boolean)
            .join(' · '),
          icon: (item?.category === 'weapon' ? 'swords' : item?.category === 'armor' || item?.category === 'shield' ? 'shield' : 'gear') as
            | 'swords'
            | 'shield'
            | 'gear',
        };
      }),
  ];
  const hasDawnItems = customItems.some(
    (ci) =>
      ci.charges?.rechargeRule === 'dawn' ||
      ci.grantedSpells?.some((gs) => gs.recharge === 'dawn') ||
      ci.upgrades?.some((u) => u.recharge === 'dawn')
  );

  const handleSaveCustomItem = (item: CustomItemEntry, saveToHb: boolean) => {
    if (saveToHb) {
      void upsertHomebrewItem(item);
    }
    onUpdate((prev) => {
      const list = prev.customItems ?? [];
      const exists = list.some((x) => x.id === item.id);
      return {
        ...prev,
        customItems: exists ? list.map((x) => (x.id === item.id ? item : x)) : [item, ...list],
      };
    });
  };

  const raceCrest = getRaceCrestRelPath(
    character.raceId,
    character.subraceId,
    character.specialHeritageId
  );

  return (
    <SheetPaperFrame
      raceCrestRelPath={raceCrest}
      fallbackKey={
        character.raceId === 'blood_elf'
          ? 'blood_elf'
          : character.raceId === 'dracthyr'
            ? 'evoker'
            : 'default'
      }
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
        </>
      }
    >
      {/* Header + Attunement Tracker */}
      <div className="sheet-header-grid">
        <PageNameplate
          name={character.name || 'Character name'}
          pageLabel="Page 2 · Gear &amp; inventory"
          crestRelPath={raceCrest}
          fallbackKey={character.raceId === 'blood_elf' ? 'blood_elf' : character.raceId === 'dracthyr' ? 'evoker' : 'default'}
        />

        <div className="sheet-card flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3">
          <div>
            <div className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-jewel-ink">
              ATTUNEMENT SLOTS ({derived.attunedCount} / {derived.attunedMax})
            </div>
            <div className="mt-1.5 flex items-center gap-2.5">
              {Array.from({ length: derived.attunedMax }).map((_, idx) => (
                <span
                  key={idx}
                  className={`wow-pip h-5 w-5 rounded-full border-2 transition ${
                    idx < derived.attunedCount
                      ? 'border-ornament bg-jewel-ink ring-2 ring-jewel'
                      : 'border-border-strong bg-canvas'
                  }`}
                />
              ))}
              {derived.attunedCount > derived.attunedMax && (
                <span className="text-xs font-bold text-danger">Over Attunement Limit!</span>
              )}
            </div>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2">
            {hasDawnItems && (
              <button
                type="button"
                onClick={() => onUpdate((prev) => applyDawnRecharge(prev))}
                className="wow-btn-secondary inline-flex items-center gap-1.5 rounded border border-border-strong bg-elevated px-3 py-1.5 text-[13px] font-bold text-ink hover:bg-inset"
              >
                <Sun className="h-3.5 w-3.5 text-warning" /> Dawn Recharge
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setItemModalAsHeirloom(true);
                setItemModalOpen(true);
              }}
              className="wow-btn-dark-gold inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-[13px] font-bold"
            >
              <Sparkles className="h-3.5 w-3.5 text-rarity-heirloom" /> + Create Heirloom
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setItemModalAsHeirloom(false);
                setItemModalOpen(true);
              }}
              className="wow-btn-primary inline-flex items-center gap-1.5 rounded bg-accent px-3 py-1.5 text-[13px] font-bold text-on-accent hover:opacity-90"
            >
              <Sparkles className="h-3.5 w-3.5" /> + Create Special Item / Artifact
            </button>
          </div>
        </div>
      </div>

      {/* Equipped: three columns, any number of items */}
      <div className="sheet-card space-y-3 p-4">
        <GrimoireSectionHeader title={`Equipped (${equippedTiles.length})`} icon="shield" />
        {equippedTiles.length === 0 ? (
          <p className="text-sm text-ink-muted">Nothing equipped. Mark items as equipped in your pack below.</p>
        ) : (
          <div className="gear-equipped-grid">
            {equippedTiles.map((tile) => (
              <div
                key={tile.key}
                className={`flex min-w-0 items-center gap-2.5 rounded-md border bg-surface px-2.5 py-2 ${
                  tile.rarity ? rarityBorderClass(tile.rarity) : 'border-border-subtle'
                }`}
              >
                <WowIconSlot size="sm" rarity={tile.rarity}>
                  <GrimoireIcon kind={tile.icon} className="h-4 w-4 text-accent-text" />
                </WowIconSlot>
                <div className="min-w-0">
                  <div className={`truncate text-sm font-semibold ${tile.rarity ? rarityTextClass(tile.rarity) : 'text-ink'}`}>
                    {tile.name}
                  </div>
                  <div className="truncate text-xs text-ink-muted">{tile.detail}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Artifact & Signature Gear Showcase */}
      <div className="sheet-card space-y-3 rounded-xl p-4">
        <GrimoireSectionHeader
          title={`ARTIFACT & EXTRAORDINARY SIGNATURE GEAR (${customItems.length})`}
          icon="star"
          align="split"
          variant="ribbon"
        />

        {customItems.length === 0 ? (
          <p className="text-sm italic text-ink-muted">
            No Artifacts, magic items, or homebrew gear created yet. Click <strong>+ Create Special Item / Artifact</strong> above or add one from <code className="rounded bg-inset px-1">Ctrl+K</code> Compendium.
          </p>
        ) : (
          <div className="sheet-gear-artifacts-grid">
            {customItems.map((item) => {
              const heirloom = isHeirloomItem(item);
              const spSpent = heirloom ? computeHeirloomSpiritSpent(item.upgrades) : 0;
              const spMax = heirloom ? (item.spiritPointsMax ?? spSpent) : 0;
              const derivedAtk = derived.weaponAttacks.find((w) => w.itemId === item.id);
              const masteryText =
                derivedAtk?.mastery?.formattedLabel ??
                (item.weaponMastery?.name?.trim()
                  ? `${item.weaponMastery.name.trim()} — ${
                      item.weaponMastery.saveAbility ? `${item.weaponMastery.saveAbility.toUpperCase()} Save ` : ''
                    }DC ${computeWeaponMasteryDc(
                      derived.modifiers[item.weaponMastery.ability ?? 'str'],
                      derived.proficiencyBonus
                    )}`
                  : null);

              return (
              <div
                key={item.id}
                className={`space-y-2.5 rounded-lg border-2 bg-canvas p-3.5 ${rarityBorderClass(item.rarity)}`}
              >
                <div className="flex items-start justify-between gap-2 border-b border-border-subtle pb-2">
                  <div className="flex items-start gap-2.5">
                    <WowIconSlot size="md" rarity={item.rarity}>
                      <GrimoireIcon
                        kind={item.category === 'weapon' || heirloom ? 'swords' : item.category === 'armor' || item.category === 'shield' ? 'shield' : 'star'}
                        className={`h-5 w-5 ${rarityTextClass(item.rarity)}`}
                      />
                    </WowIconSlot>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`font-sheet-serif text-base font-bold ${rarityTextClass(item.rarity)}`}>
                          {item.name}
                        </span>
                        <span className="rounded border border-border-subtle bg-surface px-2 py-0.5 text-xs font-bold uppercase text-ink-muted">
                          {item.rarity} {item.category}
                        </span>
                        {heirloom && (
                          <span className="rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-2 py-0.5 text-xs font-bold text-rarity-heirloom">
                            {spSpent} / {spMax} SP
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[13px] text-ink-muted">
                        {item.damageDice ? `${item.damageDice} ${item.damageType ?? ''}` : ''}
                        {item.weaponProperties ? ` · ${item.weaponProperties}` : ''}
                        {item.damageDice ? ' · ' : ''}
                        {typeof item.baseAc === 'number' ? `AC ${item.baseAc} · ` : ''}
                        {item.weightLb} lb
                      </div>
                      {masteryText && (
                        <div className="mt-1">
                          <span className="inline-block rounded border border-rarity-heirloom-border/70 bg-rarity-heirloom-soft px-2 py-0.5 text-xs font-bold text-rarity-heirloom">
                            Mastery: {masteryText}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="no-print flex flex-wrap items-center gap-1">
                    {heirloom && (
                      <button
                        type="button"
                        onClick={() => setViewHeirloomId(item.id)}
                        className="inline-flex items-center gap-1 rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-2 py-1 text-xs font-bold text-rarity-heirloom hover:opacity-90"
                      >
                        <Eye className="h-3.5 w-3.5" /> View Card
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          customItems: (prev.customItems ?? []).map((x) =>
                            x.id === item.id ? { ...x, equipped: !x.equipped } : x
                          ),
                        }))
                      }
                      className={`rounded px-2 py-1 text-xs font-bold ${
                        item.equipped ? 'bg-accent text-on-accent' : 'border border-border-subtle bg-surface text-ink-muted'
                      }`}
                    >
                      {item.equipped ? 'Equipped' : 'Stowed'}
                    </button>
                    {item.requiresAttunement && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customItems: (prev.customItems ?? []).map((x) =>
                              x.id === item.id ? { ...x, attuned: !x.attuned } : x
                            ),
                          }))
                        }
                        className={`rounded px-2 py-1 text-xs font-bold ${
                          item.attuned ? 'bg-banner text-banner-ink' : 'border border-border-subtle bg-surface text-ink-muted'
                        }`}
                      >
                        {item.attuned ? 'Attuned' : 'Attune'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingItem(item);
                        setItemModalAsHeirloom(heirloom);
                        setItemModalOpen(true);
                      }}
                      className="rounded p-1 text-ink-muted hover:bg-surface hover:text-ink"
                      title="Edit item"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          customItems: (prev.customItems ?? []).filter((x) => x.id !== item.id),
                        }))
                      }
                      className="rounded p-1 text-danger hover:bg-surface"
                      title="Delete item"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* Charges */}
                {item.charges && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded bg-surface px-2.5 py-1.5 text-[13px]">
                    <span className="font-bold text-ink">
                      Charges ({item.charges.current} / {item.charges.max} · {item.charges.rechargeRule})
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customItems: (prev.customItems ?? []).map((x) =>
                              x.id === item.id && x.charges
                                ? { ...x, charges: { ...x.charges, current: Math.max(0, x.charges.current - 1) } }
                                : x
                            ),
                          }))
                        }
                        className="h-6 w-6 rounded border border-border-subtle bg-canvas font-bold"
                      >
                        -
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdate((prev) => ({
                            ...prev,
                            customItems: (prev.customItems ?? []).map((x) =>
                              x.id === item.id && x.charges
                                ? {
                                    ...x,
                                    charges: {
                                      ...x.charges,
                                      current: Math.min(x.charges.max, x.charges.current + 1),
                                    },
                                  }
                                : x
                            ),
                          }))
                        }
                        className="h-6 w-6 rounded border border-border-subtle bg-canvas font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                )}

                {/* Modifiers */}
                {item.modifiers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.modifiers.map((m) => (
                      <span
                        key={m.id}
                        className="rounded border border-border-subtle bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent"
                      >
                        {m.target}: {m.mode} {m.value} ({m.activeWhen})
                      </span>
                    ))}
                  </div>
                )}

                {/* Unlockable Artifact Traits */}
                {(item.artifactTraits ?? []).length > 0 && (
                  <div className="space-y-1.5 border-t border-border-subtle pt-1.5">
                    <div className="text-xs font-bold uppercase text-ink-muted">Artifact Relics / Traits</div>
                    {item.artifactTraits!.map((tr) => (
                      <label key={tr.id} className="flex cursor-pointer items-start gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={tr.unlocked}
                          onChange={() =>
                            onUpdate((prev) => ({
                              ...prev,
                              customItems: (prev.customItems ?? []).map((x) =>
                                x.id === item.id
                                  ? {
                                      ...x,
                                      artifactTraits: x.artifactTraits?.map((t) =>
                                        t.id === tr.id ? { ...t, unlocked: !t.unlocked } : t
                                      ),
                                    }
                                  : x
                              ),
                            }))
                          }
                          className="mt-0.5 accent-accent"
                        />
                        <span>
                          <strong className="text-ink">{tr.name}:</strong>{' '}
                          <span className="text-ink-secondary">{tr.description}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                )}

                {/* Heirloom Upgrades */}
                {(item.upgrades ?? []).length > 0 && (
                  <div className="space-y-1.5 border-t border-border-subtle pt-1.5">
                    <div className="text-xs font-bold uppercase text-rarity-heirloom">Heirloom Upgrades</div>
                    {item.upgrades!.map((up) => {
                      const hasUses = typeof up.maxUses === 'number' && up.maxUses > 0;
                      const maxU = up.maxUses ?? 0;
                      const curU = typeof up.currentUses === 'number' ? Math.max(0, Math.min(maxU, up.currentUses)) : maxU;
                      return (
                        <div key={up.id} className="rounded border border-rarity-heirloom-border/40 bg-surface px-2.5 py-1.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <strong className="text-ink">{up.name}</strong>
                              <span className="rounded bg-rarity-heirloom-soft px-1.5 py-0.5 text-[10px] font-bold text-rarity-heirloom">
                                {up.spiritCost} SP
                              </span>
                              {up.limited && (
                                <span className="rounded bg-elevated px-1.5 py-0.5 text-[10px] font-bold uppercase text-warning">
                                  Limited
                                </span>
                              )}
                            </div>
                            {hasUses && (
                              <div className="no-print flex items-center gap-1">
                                <span className="text-[11px] font-semibold text-ink-muted">
                                  {curU}/{maxU} ({up.recharge && up.recharge !== 'none' ? up.recharge : 'manual'})
                                </span>
                                {Array.from({ length: maxU }).map((_, idx) => {
                                  const filled = idx < curU;
                                  return (
                                    <button
                                      key={idx}
                                      type="button"
                                      aria-label={`Use ${up.name} ${idx + 1}`}
                                      onClick={() =>
                                        onUpdate((prev) => ({
                                          ...prev,
                                          customItems: (prev.customItems ?? []).map((x) =>
                                            x.id === item.id
                                              ? {
                                                  ...x,
                                                  upgrades: x.upgrades?.map((u) =>
                                                    u.id === up.id
                                                      ? { ...u, currentUses: idx + 1 === curU ? idx : idx + 1 }
                                                      : u
                                                  ),
                                                }
                                              : x
                                          ),
                                        }))
                                      }
                                      className={`h-3 w-3 rounded-full border border-rarity-heirloom-border ${
                                        filled ? 'bg-rarity-heirloom-border' : 'bg-canvas'
                                      }`}
                                    />
                                  );
                                })}
                              </div>
                            )}
                          </div>
                          {up.description && <p className="mt-0.5 text-ink-secondary">{up.description}</p>}
                        </div>
                      );
                    })}
                  </div>
                )}

                {item.description && (
                  <p className="text-sm leading-snug text-ink-secondary">{item.description}</p>
                )}

                {item.loreText && (
                  <p className="border-t border-border-subtle pt-1.5 text-[13px] italic text-ink-muted">
                    “{item.loreText}”
                  </p>
                )}
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Bottom 2 Columns: Standard Equipment & Backpack | Coinage & Encumbrance */}
      <div className="sheet-gear-bottom-grid">
        <div className="sheet-card space-y-2.5 rounded-xl p-4">
          <GrimoireSectionHeader title="STANDARD GEAR, ARMOR & BACKPACK" icon="gear" />

          <div className="no-print flex flex-wrap gap-2">
            <select
              value={stdItemToAdd}
              onChange={(e) => setStdItemToAdd(e.target.value)}
              className="wow-input flex-1 rounded border border-border-subtle bg-canvas px-2.5 py-1.5 text-sm text-ink"
            >
              {ITEMS_DATA.map((i) => (
                <option key={i.id} value={i.id}>{i.name} ({i.category})</option>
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
                      instanceId: `inv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                      itemId: stdItemToAdd,
                      quantity: 1,
                      equipped: false,
                    },
                  ],
                }))
              }
              className="wow-btn-primary inline-flex items-center gap-1 rounded bg-accent px-3 py-1.5 text-[13px] font-bold text-on-accent"
            >
              <Plus className="h-3.5 w-3.5" /> Add Item
            </button>
          </div>

          <div className="no-print flex gap-2">
            <input
              type="text"
              value={customPackName}
              onChange={(e) => setCustomPackName(e.target.value)}
              placeholder="Add custom pack item / consumable (e.g. Healing Potion)..."
              className="wow-input flex-1 rounded border border-border-subtle bg-canvas px-2.5 py-1.5 text-sm text-ink"
            />
            <button
              type="button"
              onClick={() => {
                if (!customPackName.trim()) return;
                onUpdate((prev) => ({
                  ...prev,
                  inventory: [
                    ...prev.inventory,
                    {
                      instanceId: `cust-${Date.now()}`,
                      itemId: 'ammo_pouch',
                      customName: customPackName.trim(),
                      quantity: 1,
                      equipped: false,
                    },
                  ],
                }));
                setCustomPackName('');
              }}
              className="wow-btn-secondary rounded border border-border-strong bg-elevated px-3 py-1.5 text-[13px] font-bold text-ink"
            >
              + Add
            </button>
          </div>

          <div className="max-h-72 space-y-1.5 overflow-y-auto pr-1">
            {character.inventory.map((entry) => {
              const item = ITEMS_DATA.find((i) => i.id === entry.itemId);
              const label = entry.customName ?? item?.name ?? entry.itemId;
              return (
                <div
                  key={entry.instanceId}
                  className="flex items-center justify-between gap-2 rounded border border-border-subtle bg-canvas px-2.5 py-1.5 text-sm"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <WowIconSlot size="sm">
                      <GrimoireIcon
                        kind={item?.category === 'weapon' ? 'swords' : item?.category === 'armor' || item?.category === 'shield' ? 'shield' : 'gear'}
                        className="h-4 w-4 text-accent"
                      />
                    </WowIconSlot>
                    <input
                      type="number"
                      min={1}
                      value={entry.quantity}
                      onChange={(e) => {
                        const q = Math.max(1, Number(e.target.value) || 1);
                        onUpdate((prev) => ({
                          ...prev,
                          inventory: prev.inventory.map((x) =>
                            x.instanceId === entry.instanceId ? { ...x, quantity: q } : x
                          ),
                        }));
                      }}
                      className="w-11 rounded border border-border-subtle bg-surface py-0.5 text-center text-xs font-bold text-ink"
                    />
                    <RuleTrigger entry={lookupRuleEntry('item', entry.itemId)} className="min-w-0">
                      <span className="block truncate font-semibold text-ink hover:text-accent">{label}</span>
                    </RuleTrigger>
                  </div>

                  <div className="no-print flex shrink-0 items-center gap-1.5">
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
                      className={`rounded px-2 py-0.5 text-xs font-bold ${
                        entry.equipped ? 'bg-accent text-on-accent' : 'bg-elevated text-ink-muted'
                      }`}
                    >
                      {entry.equipped ? 'Equipped' : 'Pack'}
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
                      className={`rounded px-2 py-0.5 text-xs font-bold ${
                        entry.attuned ? 'bg-banner text-banner-ink' : 'bg-elevated text-ink-muted'
                      }`}
                    >
                      {entry.attuned ? '★' : 'Attune'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate((prev) => ({
                          ...prev,
                          inventory: prev.inventory.filter((x) => x.instanceId !== entry.instanceId),
                        }))
                      }
                      className="text-danger hover:opacity-80"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="space-y-3.5">
          {/* Coinage (Gold, Silver, Copper only) */}
          <div className="sheet-card space-y-2.5 rounded-xl p-4">
            <GrimoireSectionHeader title="COINAGE" icon="coins" />
            <div className="wow-money-frame grid grid-cols-3 gap-2 rounded-md border border-border-strong bg-canvas px-2 py-2">
              {(
                [
                  { key: 'gp', label: 'Gold (GP)', swatchClass: 'bg-rarity-legendary border-ornament' },
                  { key: 'sp', label: 'Silver (SP)', swatchClass: 'bg-inset border-border-strong' },
                  { key: 'cp', label: 'Copper (CP)', swatchClass: 'bg-warning border-border-strong' },
                ] as const
              ).map((coin) => (
                <div key={coin.key} className="px-1.5 py-1 text-center">
                  <div className="mb-0.5 flex items-center justify-center gap-1.5 text-xs font-bold uppercase text-inherit opacity-90">
                    <span className={`inline-block h-2.5 w-2.5 rounded-full border ${coin.swatchClass}`} />
                    <span>{coin.label}</span>
                  </div>
                  <input
                    type="number"
                    min={0}
                    aria-label={coin.label}
                    value={character.currency[coin.key]}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        currency: { ...prev.currency, [coin.key]: Math.max(0, Number(e.target.value) || 0) },
                      }))
                    }
                    className="stat-number-input w-full bg-transparent text-center font-sheet-serif text-2xl font-bold text-inherit focus:outline-none"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Encumbrance & Carrying Capacity */}
          <div className="sheet-card space-y-2.5 rounded-xl p-4">
            <GrimoireSectionHeader title="ENCUMBRANCE & CARRYING CAPACITY" icon="anvil" />
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-ink">Carried Weight</span>
              <span className={`font-bold ${totalWeightLb > maxCarryLb ? 'text-danger' : 'text-ink'}`}>
                {totalWeightLb} / {maxCarryLb} lb
              </span>
            </div>
            <div className="wow-bar-track h-3 w-full overflow-hidden rounded-full">
              <div
                className={`wow-bar-fill h-full transition-all duration-300 ${totalWeightLb > maxCarryLb ? 'bg-danger' : 'bg-accent'}`}
                style={{ width: `${carryPct}%` }}
              />
            </div>
            <p className="text-[13px] text-ink-muted">
              Based on Strength {derived.abilities.str} ({character.raceId === 'tauren' || character.featIds.includes('brawn') ? '30 lb/pt Powerful Build' : '15 lb/pt standard'}).
            </p>
          </div>
        </div>
      </div>
    </SheetPaperFrame>
  );
}
