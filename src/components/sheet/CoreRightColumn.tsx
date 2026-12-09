import { useState } from 'react';
import { ChevronRight, Sword } from 'lucide-react';
import type { CharacterState, DerivedCharacterStats } from '../../types/index.js';
import {
  computeHeirloomSpiritSpent,
  getClassById,
  getRaceById,
  getSpecialHeritageById,
  getSubraceById,
  lookupRuleEntry,
} from '../../engine/index.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { isHeirloomItem, type AdvState } from '../shared/sheetUtils.js';
import { RuleTrigger } from '../compendium/RuleTooltip.js';
import { HeirloomCardModal } from '../homebrew/HeirloomCardModal.js';
import { GrimoireSectionHeader } from './SheetOrnaments.js';
import { ClassResourcesSection, ConditionsSection } from './CoreMiddleColumn.js';

type FeatureRow = { key: string; name: string; source: string; description: string; level: number; entry: ReturnType<typeof lookupRuleEntry> };

/** Race traits and class/spec features the hero has unlocked, newest class features first. */
function collectFeatures(character: CharacterState): FeatureRow[] {
  const rows: FeatureRow[] = [];
  for (const cEntry of character.classes) {
    const cls = getClassById(cEntry.classId);
    if (!cls) continue;
    for (const f of cls.features) {
      if (f.level <= cEntry.level) {
        rows.push({
          key: `cls-${cls.id}-${f.id}`,
          name: f.name,
          source: `${cls.name} ${f.level}`,
          description: f.description,
          level: f.level,
          entry: lookupRuleEntry('class_feature', f.id, { classId: cls.id }),
        });
      }
    }
    const spec = cls.specializations.find((s) => s.id === cEntry.specializationId);
    for (const sf of spec?.features ?? []) {
      if (sf.level <= cEntry.level) {
        rows.push({
          key: `spec-${spec!.id}-${sf.id}`,
          name: sf.name,
          source: `${spec!.name} ${sf.level}`,
          description: sf.description,
          level: sf.level,
          entry: lookupRuleEntry('spec_feature', sf.id, { classId: cls.id, specId: spec!.id }),
        });
      }
    }
  }
  rows.sort((a, b) => b.level - a.level);

  const race = getRaceById(character.raceId);
  const heritage = getSpecialHeritageById(character.specialHeritageId);
  const subrace = heritage ? undefined : getSubraceById(character.raceId, character.subraceId);
  const raceRows: FeatureRow[] = [
    ...(race?.traits ?? []).map((t) => ({
      key: `race-${t.id}`,
      name: t.name,
      source: race?.name ?? 'Race',
      description: t.description,
      level: 0,
      entry: lookupRuleEntry('race_trait', t.id, { raceId: character.raceId }),
    })),
    ...((heritage?.traits ?? subrace?.traits) ?? []).map((t) => ({
      key: `sub-${t.id}`,
      name: t.name,
      source: heritage?.name ?? subrace?.name ?? 'Heritage',
      description: t.description,
      level: 0,
      entry: lookupRuleEntry('race_trait', t.id, {
        raceId: character.raceId,
        subraceId: character.subraceId,
        heritageId: character.specialHeritageId,
      }),
    })),
  ];
  return [...rows, ...raceRows];
}

const FEATURE_PREVIEW = 4;

export function CoreRightColumn({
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
  const [viewHeirloomId, setViewHeirloomId] = useState<string | null>(null);
  const setSheetPage = useProfileStore((s) => s.setSheetPage);
  const features = collectFeatures(character);
  const heirlooms = (character.customItems ?? []).filter((i) => isHeirloomItem(i));
  const modifierEntries = Object.entries(derived.modifierBreakdowns);

  return (
    <div className="sheet-col">
      <ClassResourcesSection character={character} derived={derived} onUpdate={onUpdate} onRoll={onRoll} />

      <ConditionsSection character={character} derived={derived} onUpdate={onUpdate} />

      <section className="space-y-3.5">
        <GrimoireSectionHeader title="Features & Traits" />
        {features.length === 0 ? (
          <p className="text-[13px] text-text-muted">No features yet.</p>
        ) : (
          <div className="space-y-3.5">
            {features.slice(0, FEATURE_PREVIEW).map((f) => (
              <div key={f.key} className="border-l-2 border-race-trim pl-3">
                <div className="flex items-baseline justify-between gap-2">
                  <RuleTrigger entry={f.entry}>
                    <span className="text-[13px] font-semibold text-text hover:text-accent-text">{f.name}</span>
                  </RuleTrigger>
                  <span className="shrink-0 text-[11px] text-text-muted">{f.source}</span>
                </div>
                <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-text-muted">{f.description}</p>
              </div>
            ))}
            {features.length > FEATURE_PREVIEW && (
              <button
                type="button"
                onClick={() => setSheetPage('powers')}
                className="no-print inline-flex items-center gap-1 text-xs font-medium text-accent-text hover:underline"
              >
                All {features.length} features on Powers <ChevronRight className="h-3 w-3" />
              </button>
            )}
          </div>
        )}
      </section>

      {heirlooms.length > 0 && (
        <section className="space-y-3.5">
          <GrimoireSectionHeader title="Heirloom" />
          {heirlooms.map((item) => {
            const spSpent = computeHeirloomSpiritSpent(item.upgrades);
            const spMax = item.spiritPointsMax ?? spSpent;
            const attack = derived.weaponAttacks.find((w) => w.itemId === item.id);
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setViewHeirloomId(item.id)}
                className="flex w-full items-center gap-3 rounded-md border border-heirloom bg-surface p-3.5 text-left transition hover:bg-surface-2"
                title="Open heirloom card"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[1.5px] border-heirloom text-heirloom">
                  <Sword className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold text-heirloom">{item.name}</span>
                  <span className="block text-[11px] text-text-muted">
                    {attack?.mastery ? `Mastery DC ${attack.mastery.dc} · ` : ''}
                    {spSpent} / {spMax} SP
                  </span>
                </span>
                <ChevronRight className="h-4 w-4 text-text-muted" />
              </button>
            );
          })}
        </section>
      )}

      {(modifierEntries.length > 0 || derived.customModifierNotes.length > 0) && (
        <section className="space-y-3">
          <GrimoireSectionHeader title="Active Modifiers" />
          <div className="space-y-1.5">
            {modifierEntries.slice(0, 8).map(([target, list]) => (
              <div key={target} className="flex items-start justify-between gap-3 text-xs">
                <span className="text-text-muted">{target}</span>
                <span className="text-right font-medium text-text">
                  {list
                    .map((m) => `${m.mode === 'add' && Number(m.value) >= 0 ? `+${m.value}` : m.value} (${m.sourceLabel})`)
                    .join(', ')}
                </span>
              </div>
            ))}
            {derived.customModifierNotes.map((n, i) => (
              <p key={i} className="text-xs text-text-muted">
                <span className="font-semibold text-text">{n.sourceLabel}:</span> {n.note}
              </p>
            ))}
          </div>
        </section>
      )}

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
