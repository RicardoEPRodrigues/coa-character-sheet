import { useEffect, useState } from 'react';
import { RefreshCw, Shield, Sparkles, Swords, X } from 'lucide-react';
import type { CustomItemEntry, DerivedCharacterStats, WeaponAttackEntry } from '../../types/index.js';
import { computeHeirloomSpiritSpent, computeWeaponMasteryDc, getSpellById } from '../../engine/index.js';
import { formatSigned } from '../shared/sheetUtils.js';

export function HeirloomCardModal({
  open,
  item,
  derived,
  derivedAttack,
  onClose,
  onUpdateUpgradeUses,
  onUpdateGrantedSpellUses,
}: {
  open: boolean;
  item: CustomItemEntry | null;
  derived?: DerivedCharacterStats;
  derivedAttack?: WeaponAttackEntry;
  onClose: () => void;
  onUpdateUpgradeUses?: (itemId: string, upgradeId: string, nextUses: number) => void;
  onUpdateGrantedSpellUses?: (itemId: string, grantedSpellId: string, nextUses: number) => void;
}) {
  const [side, setSide] = useState<'front' | 'back'>('front');

  useEffect(() => {
    if (open) setSide('front');
  }, [open, item?.id]);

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

  if (!open || !item) return null;

  const spiritSpent = computeHeirloomSpiritSpent(item.upgrades);
  const spiritMax = typeof item.spiritPointsMax === 'number' ? item.spiritPointsMax : spiritSpent;

  let masteryLabel: string | null = derivedAttack?.mastery?.formattedLabel ?? null;
  if (!masteryLabel && item.weaponMastery?.name?.trim()) {
    const ab = item.weaponMastery.ability ?? 'str';
    const mod = derived?.modifiers[ab] ?? 0;
    const pb = derived?.proficiencyBonus ?? 2;
    const dc = computeWeaponMasteryDc(mod, pb);
    masteryLabel = item.weaponMastery.saveAbility
      ? `${item.weaponMastery.name.trim()} — ${item.weaponMastery.saveAbility.toUpperCase()} Save DC ${dc}`
      : `${item.weaponMastery.name.trim()} — DC ${dc}`;
  }

  const loreParagraphs = (item.ancestralLore || item.loreText || '')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const grantedSpells = (item.grantedSpells ?? []).map((gs) => {
    const srd = gs.spellId ? getSpellById(gs.spellId) : undefined;
    const sp = gs.customSpell;
    return {
      entry: gs,
      name: srd?.name ?? sp?.name ?? 'Granted Spell',
      level: srd?.level ?? sp?.level ?? 0,
      school: srd?.school ?? sp?.school ?? 'Evocation',
      castingTime: srd?.castingTime ?? sp?.castingTime ?? '1 action',
      range: srd?.range ?? sp?.range ?? '60 feet',
      components: srd?.components ?? sp?.components ?? 'V, S',
      duration: srd?.duration ?? sp?.duration ?? 'Instantaneous',
      concentration: srd?.concentration ?? sp?.concentration ?? false,
      ritual: srd?.ritual ?? sp?.ritual ?? false,
      description: srd?.description ?? sp?.description ?? '',
      damageFormula: sp?.damageFormula,
      damageType: sp?.damageType,
    };
  });

  return (
    <div
      data-hoa-modal="true"
      onClick={onClose}
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="sheet-paper flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border-2 border-rarity-heirloom-border bg-surface shadow-2xl"
      >
        {/* Top Modal Controls */}
        <div className="flex items-center justify-between border-b border-rarity-heirloom-border/60 bg-chrome px-4 py-2.5 text-chrome-ink">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-rarity-heirloom" />
            <span className="font-sheet-serif text-xs font-bold uppercase tracking-widest text-rarity-heirloom">
              Heirloom Card · {side === 'front' ? 'Front (Arsenal & Upgrades)' : 'Back (Spells & Lore)'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSide((s) => (s === 'front' ? 'back' : 'front'))}
              aria-pressed={side === 'back'}
              className="wow-btn-dark-gold inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-bold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Flip Card</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Heirloom card"
              className="rounded p-1 text-chrome-muted hover:bg-chrome-elevated hover:text-chrome-ink"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Card Body */}
        <div className="flex-1 space-y-4 overflow-y-auto bg-canvas p-5">
          {side === 'front' ? (
            <>
              {/* Front Header + Circular Spirit Points Medallion */}
              <div className="flex items-start justify-between gap-3 border-b-2 border-rarity-heirloom-border/50 pb-3">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-rarity-heirloom">
                    Evolving Ancestral Armament
                  </div>
                  <h2 className="font-sheet-serif mt-0.5 text-2xl font-bold tracking-wide text-rarity-heirloom">
                    {item.name}
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold capitalize text-ink-secondary">
                    {item.rarity} {item.category}
                    {item.requiresAttunement ? (item.attuned ? ' · Attuned' : ' · Requires Attunement') : ''}
                  </p>
                </div>

                {/* Circular Spirit Points Medallion */}
                <div
                  className="flex shrink-0 flex-col items-center"
                  title={`Spirit Points: ${spiritSpent} / ${spiritMax} SP invested`}
                >
                  <div className="flex h-14 w-14 flex-col items-center justify-center rounded-full border-2 border-rarity-heirloom-border bg-rarity-heirloom-soft shadow-md">
                    <span className="font-sheet-serif text-xl font-bold leading-none text-rarity-heirloom">
                      {spiritMax}
                    </span>
                    <span className="text-[9px] font-extrabold uppercase tracking-wider text-rarity-heirloom">
                      SP
                    </span>
                  </div>
                  <span className="mt-1 text-[10px] font-bold text-ink-muted">
                    {spiritSpent} / {spiritMax} SP
                  </span>
                </div>
              </div>

              {/* Weapon Artwork */}
              <div className="flex items-center justify-center overflow-hidden rounded-xl border border-rarity-heirloom-border/60 bg-surface p-3">
                {item.artworkDataUrl ? (
                  <img
                    src={item.artworkDataUrl}
                    alt={item.name}
                    className="max-h-48 w-auto rounded-lg object-contain"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center gap-1.5 py-6 text-rarity-heirloom">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-rarity-heirloom-border bg-rarity-heirloom-soft">
                      <Swords className="h-8 w-8" />
                    </div>
                    <span className="font-sheet-serif text-xs font-bold uppercase tracking-widest">
                      {item.name}
                    </span>
                  </div>
                )}
              </div>

              {/* Base Attack & Weapon Properties */}
              <div className="rounded-lg border border-rarity-heirloom-border/60 bg-surface p-3 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-bold text-ink">
                    {derivedAttack ? derivedAttack.damageExpression : item.damageDice ?? '—'}{' '}
                    <span className="capitalize">{item.damageType ?? ''}</span>
                    {item.weaponProperties ? ` · ${item.weaponProperties}` : ''}
                  </div>
                  {derivedAttack && (
                    <span className="rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-2 py-0.5 text-xs font-bold text-rarity-heirloom">
                      Attack {formatSigned(derivedAttack.attackBonus)} · {derivedAttack.rangeLabel}
                    </span>
                  )}
                </div>

                {masteryLabel && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle pt-1.5 text-xs">
                    <span className="inline-flex items-center gap-1 rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-2 py-0.5 font-bold text-rarity-heirloom">
                      <Shield className="h-3 w-3" />
                      Mastery: {masteryLabel}
                    </span>
                    {item.weaponMastery?.notes && (
                      <span className="text-ink-secondary">{item.weaponMastery.notes}</span>
                    )}
                  </div>
                )}
              </div>

              {/* Itemized Upgrades List */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="font-sheet-serif text-xs font-bold uppercase tracking-wider text-rarity-heirloom">
                    Heirloom Upgrades ({(item.upgrades ?? []).length})
                  </h3>
                  <span className="text-[11px] font-semibold text-ink-muted">
                    {spiritSpent} / {spiritMax} Spirit Points Used
                  </span>
                </div>

                {(item.upgrades ?? []).length === 0 ? (
                  <p className="rounded border border-border-subtle bg-surface p-3 text-xs italic text-ink-muted">
                    No upgrades inscribed yet. Edit this Heirloom to add Spirit Point upgrades.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(item.upgrades ?? []).map((up) => {
                      const hasUses = typeof up.maxUses === 'number' && up.maxUses > 0;
                      const maxU = up.maxUses ?? 0;
                      const curU = typeof up.currentUses === 'number' ? Math.max(0, Math.min(maxU, up.currentUses)) : maxU;

                      return (
                        <div
                          key={up.id}
                          className="rounded-lg border border-rarity-heirloom-border/50 bg-surface p-3 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-ink">{up.name}</span>
                              {typeof up.level === 'number' && (
                                <span className="rounded bg-elevated px-1.5 py-0.5 text-[10px] font-bold text-ink-secondary">
                                  Lv.{up.level}
                                </span>
                              )}
                              <span className="rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-1.5 py-0.5 text-[10px] font-bold text-rarity-heirloom">
                                {up.spiritCost} SP
                              </span>
                              {up.limited && (
                                <span className="rounded border border-warning bg-elevated px-1.5 py-0.5 text-[10px] font-bold uppercase text-warning">
                                  Limited
                                </span>
                              )}
                            </div>

                            {hasUses && (
                              <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-semibold text-ink-muted">
                                  {curU}/{maxU} ({up.recharge && up.recharge !== 'none' ? up.recharge : 'manual'})
                                </span>
                                <div className="flex items-center gap-1">
                                  {Array.from({ length: maxU }).map((_, idx) => {
                                    const filled = idx < curU;
                                    return (
                                      <button
                                        key={idx}
                                        type="button"
                                        aria-label={`Toggle ${up.name} use ${idx + 1}`}
                                        onClick={() =>
                                          onUpdateUpgradeUses?.(
                                            item.id,
                                            up.id,
                                            idx + 1 === curU ? idx : idx + 1
                                          )
                                        }
                                        className={`h-3.5 w-3.5 rounded-full border border-rarity-heirloom-border transition ${
                                          filled ? 'bg-rarity-heirloom-border' : 'bg-canvas'
                                        }`}
                                      />
                                    );
                                  })}
                                </div>
                              </div>
                            )}
                          </div>
                          {up.description && (
                            <p className="mt-1 leading-snug text-ink-secondary">{up.description}</p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {item.description && (
                  <div className="rounded-lg border border-border-subtle bg-surface p-3 text-xs text-ink-secondary">
                    <div className="mb-0.5 text-[10px] font-bold uppercase text-ink-muted">Notes</div>
                    {item.description}
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {/* Back Face: Granted Spells + Ancestral Lore */}
              <div className="border-b-2 border-rarity-heirloom-border/50 pb-2.5">
                <div className="text-[11px] font-bold uppercase tracking-widest text-rarity-heirloom">
                  Innate Magic &amp; Chronicle
                </div>
                <h2 className="font-sheet-serif mt-0.5 text-2xl font-bold tracking-wide text-rarity-heirloom">
                  {item.name}
                </h2>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-sheet-serif text-xs font-bold uppercase tracking-wider text-rarity-heirloom">
                  Granted Spells ({grantedSpells.length})
                </h3>
                {grantedSpells.length === 0 ? (
                  <p className="rounded border border-border-subtle bg-surface p-3 text-xs italic text-ink-muted">
                    No spells bound to this Heirloom.
                  </p>
                ) : (
                  grantedSpells.map((gs) => {
                    const hasUses = typeof gs.entry.usesMax === 'number' && gs.entry.usesMax > 0;
                    const maxU = gs.entry.usesMax ?? 0;
                    const curU =
                      typeof gs.entry.usesRemaining === 'number'
                        ? Math.max(0, Math.min(maxU, gs.entry.usesRemaining))
                        : maxU;

                    const atkStr =
                      typeof gs.entry.fixedAttackBonus === 'number'
                        ? `Fixed Attack: ${formatSigned(gs.entry.fixedAttackBonus)}`
                        : typeof derived?.spellcasting.spellAttackBonus === 'number'
                          ? `Hero Attack: ${formatSigned(derived.spellcasting.spellAttackBonus)}`
                          : null;
                    const dcStr =
                      typeof gs.entry.fixedSaveDc === 'number'
                        ? `Fixed Save DC: ${gs.entry.fixedSaveDc}`
                        : typeof derived?.spellcasting.spellSaveDc === 'number'
                          ? `Hero Save DC: ${derived.spellcasting.spellSaveDc}`
                          : null;

                    return (
                      <div
                        key={gs.entry.id}
                        className="space-y-1.5 rounded-lg border border-rarity-heirloom-border/60 bg-surface p-3.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div>
                            <div className="font-sheet-serif text-base font-bold text-ink">{gs.name}</div>
                            <div className="text-[11px] italic text-ink-muted">
                              {gs.level === 0 ? 'Cantrip' : `Level ${gs.level}`} {gs.school}
                              {gs.concentration ? ' · Concentration' : ''}
                              {gs.ritual ? ' · Ritual' : ''}
                            </div>
                          </div>

                          {hasUses && (
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] font-semibold text-ink-muted">
                                {curU}/{maxU} ({gs.entry.recharge ?? 'long'})
                              </span>
                              {Array.from({ length: maxU }).map((_, idx) => {
                                const filled = idx < curU;
                                return (
                                  <button
                                    key={idx}
                                    type="button"
                                    aria-label={`Toggle ${gs.name} use ${idx + 1}`}
                                    onClick={() =>
                                      onUpdateGrantedSpellUses?.(
                                        item.id,
                                        gs.entry.id,
                                        idx + 1 === curU ? idx : idx + 1
                                      )
                                    }
                                    className={`h-3.5 w-3.5 rounded-full border border-rarity-heirloom-border transition ${
                                      filled ? 'bg-rarity-heirloom-border' : 'bg-canvas'
                                    }`}
                                  />
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-1 rounded bg-canvas px-2.5 py-1.5 text-[11px] text-ink-secondary">
                          <div><strong className="text-ink">Casting Time:</strong> {gs.castingTime}</div>
                          <div><strong className="text-ink">Range:</strong> {gs.range}</div>
                          <div><strong className="text-ink">Components:</strong> {gs.components}</div>
                          <div><strong className="text-ink">Duration:</strong> {gs.duration}</div>
                        </div>

                        {(atkStr || dcStr || gs.damageFormula) && (
                          <div className="flex flex-wrap gap-1.5">
                            {atkStr && (
                              <span className="rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-2 py-0.5 text-[11px] font-bold text-rarity-heirloom">
                                {atkStr}
                              </span>
                            )}
                            {dcStr && (
                              <span className="rounded border border-rarity-heirloom-border bg-rarity-heirloom-soft px-2 py-0.5 text-[11px] font-bold text-rarity-heirloom">
                                {dcStr}
                              </span>
                            )}
                            {gs.damageFormula && (
                              <span className="rounded border border-border-subtle bg-elevated px-2 py-0.5 text-[11px] font-bold text-ink">
                                {gs.damageFormula} {gs.damageType ?? ''}
                              </span>
                            )}
                          </div>
                        )}

                        {gs.description && (
                          <p className="leading-relaxed text-ink-secondary">{gs.description}</p>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <div className="space-y-2">
                <h3 className="font-sheet-serif text-xs font-bold uppercase tracking-wider text-rarity-heirloom">
                  Ancestral Lore
                </h3>
                {loreParagraphs.length === 0 ? (
                  <p className="rounded border border-border-subtle bg-surface p-3 text-xs italic text-ink-muted">
                    No ancestral chronicle recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2.5 rounded-lg border border-border-subtle bg-surface p-3.5 text-sm leading-relaxed text-ink-secondary">
                    {loreParagraphs.map((para, idx) => (
                      <p key={idx}>{para}</p>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Authentic HEIRLOOM Footer Plaque */}
        <div className="flex items-center justify-center border-t-2 border-rarity-heirloom-border bg-rarity-heirloom-soft px-4 py-2">
          <span className="font-sheet-serif text-sm font-bold uppercase tracking-[0.26em] text-rarity-heirloom">
            HEIRLOOM
          </span>
        </div>
      </div>
    </div>
  );
}
