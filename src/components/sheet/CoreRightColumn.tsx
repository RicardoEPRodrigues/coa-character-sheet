import { useState } from 'react';
import { ArrowRight, Eye, ShieldCheck, Sparkles } from 'lucide-react';
import type { CharacterState, DerivedCharacterStats } from '../../types/index.js';
import { computeHeirloomSpiritSpent } from '../../engine/index.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { isHeirloomItem, rarityTextClass } from '../shared/sheetUtils.js';
import { HeirloomCardModal } from '../homebrew/HeirloomCardModal.js';
import { GrimoireIcon, GrimoireSectionHeader, WowIconSlot } from './SheetOrnaments.js';

export function CoreRightColumn({
  character,
  derived,
  onUpdate,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: (updater: (prev: CharacterState) => CharacterState) => void;
}) {
  const [viewHeirloomId, setViewHeirloomId] = useState<string | null>(null);
  const setSheetPage = useProfileStore((s) => s.setSheetPage);
  const equippedCustom = (character.customItems ?? []).filter((i) => i.equipped);
  const modifierEntries = Object.entries(derived.modifierBreakdowns);

  return (
    <div className="sheet-core-right">
      <div className="sheet-core-right-inner">
        {/* 4 Stacked Flavour Boxes */}
        <div className="space-y-3">
          {(
            [
              { key: 'personalityTraits', label: 'PERSONALITY TRAITS' },
              { key: 'ideals', label: 'IDEALS' },
              { key: 'bonds', label: 'BONDS' },
              { key: 'flaws', label: 'FLAWS' },
            ] as const
          ).map((rp) => (
            <div key={rp.key} className="sheet-card rounded-xl p-4">
              <GrimoireSectionHeader title={rp.label} icon="quill" className="mb-1.5" />
              <textarea
                rows={3}
                value={character[rp.key]}
                onChange={(e) => onUpdate((prev) => ({ ...prev, [rp.key]: e.target.value }))}
                className="w-full resize-y bg-transparent text-sm leading-relaxed text-ink placeholder-ink-muted focus:outline-none"
                placeholder={`Enter ${rp.label.toLowerCase()}...`}
              />
            </div>
          ))}
        </div>

        {/* Quick Summary: Signature Gear, Active Modifiers & Quick Navigation */}
        <div className="sheet-card flex flex-1 flex-col justify-between gap-3 rounded-xl p-4 text-sm">
          <div className="space-y-2.5">
            <GrimoireSectionHeader
              title="SIGNATURE GEAR & MODIFIERS"
              icon="gear"
              align="split"
              rightSlot={
                <span className="rounded bg-accent-soft px-2 py-0.5 text-xs font-bold text-accent">
                  Attuned {derived.attunedCount}/{derived.attunedMax}
                </span>
              }
            />

            {equippedCustom.length === 0 && modifierEntries.length === 0 ? (
              <p className="text-sm italic text-ink-muted">
                Equip Artifacts on Page 2 or add Blessings on Page 3 to see active stat modifiers here.
              </p>
            ) : (
              <div className="space-y-2">
                {equippedCustom.map((item) => {
                  const heirloom = isHeirloomItem(item);
                  const spSpent = heirloom ? computeHeirloomSpiritSpent(item.upgrades) : 0;
                  const spMax = heirloom ? (item.spiritPointsMax ?? spSpent) : 0;
                  return (
                    <div key={item.id} className="flex items-start gap-2.5 rounded border border-border-subtle bg-canvas px-2.5 py-2">
                      <WowIconSlot size="md" rarity={item.rarity}>
                        <GrimoireIcon kind="star" className={`h-5 w-5 ${rarityTextClass(item.rarity)}`} />
                      </WowIconSlot>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`truncate font-bold ${rarityTextClass(item.rarity)}`}>
                            {item.name}
                          </span>
                          <span className="text-xs font-bold uppercase text-ink-muted">
                            {heirloom
                              ? `${spSpent}/${spMax} SP`
                              : item.attuned
                                ? 'Attuned'
                                : item.requiresAttunement
                                  ? 'Unattuned'
                                  : item.rarity}
                          </span>
                        </div>
                        {heirloom && (
                          <div className="mt-1 flex items-center gap-1.5">
                            <span className="rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-1.5 py-0.5 text-[10px] font-bold uppercase text-rarity-heirloom">
                              HEIRLOOM
                            </span>
                            <button
                              type="button"
                              onClick={() => setViewHeirloomId(item.id)}
                              className="no-print inline-flex items-center gap-1 rounded border border-rarity-heirloom-border bg-surface px-2 py-0.5 text-[11px] font-bold text-rarity-heirloom hover:bg-rarity-heirloom-soft"
                            >
                              <Eye className="h-3 w-3" /> View Card
                            </button>
                          </div>
                        )}
                        {item.charges && (
                          <div className="text-xs text-ink-secondary">
                            Charges: {item.charges.current} / {item.charges.max} ({item.charges.rechargeRule})
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}

                {modifierEntries.slice(0, 8).map(([target, list]) => (
                  <div key={target} className="flex items-start justify-between gap-2 text-[13px]">
                    <span className="font-bold uppercase text-ink-muted">{target}</span>
                    <span className="text-right font-semibold text-ink">
                      {list.map((m) => `${m.mode === 'add' && Number(m.value) >= 0 ? `+${m.value}` : m.value} (${m.sourceLabel})`).join(', ')}
                    </span>
                  </div>
                ))}

                {derived.customModifierNotes.map((n, i) => (
                  <div key={i} className="rounded border border-border-subtle bg-elevated px-2.5 py-1.5 text-[13px] text-ink-secondary">
                    <strong className="text-ink">{n.sourceLabel}:</strong> {n.note}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Navigation Links to Pages 2 & 3 */}
          <div className="no-print space-y-2.5 pt-1">
            <div className="wow-divider-strip grimoire-only w-full" aria-hidden="true" />
            <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSheetPage('gear')}
              className="wow-btn-secondary inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-2 text-[13px] font-bold"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-current" />
              <span>Page 2: Gear</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSheetPage('powers')}
              className="wow-btn-secondary inline-flex items-center justify-center gap-1.5 rounded px-2.5 py-2 text-[13px] font-bold"
            >
              <Sparkles className="h-3.5 w-3.5 text-current" />
              <span>Page 3: Powers</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            </div>
          </div>
        </div>
      </div>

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
