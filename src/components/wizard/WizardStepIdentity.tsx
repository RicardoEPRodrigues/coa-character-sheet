import { ABILITIES, ABILITY_LABELS, type AbilityKey, type FactionId } from '../../types/index.js';
import { getRaceById, RACES_DATA } from '../../engine/index.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { CheckCircle2 } from 'lucide-react';
import { FACTION_CREST_PATHS } from '../../themes/assetResolver.js';
import { getAutoThemeForCharacter } from '../../themes/themeRegistry.js';
import { ALIGNMENT_OPTIONS } from '../shared/sheetUtils.js';

export interface WizardIdentityState {
  name: string;
  playerName: string;
  alignment: string;
  startingLevel: number;
  faction: FactionId;
  raceId: string;
  subraceId: string;
  specialHeritageId: string;
  useTashaCustomOrigin: boolean;
  tashaPattern: '2_1' | '1_1_1';
  tashaPrimaryAb: AbilityKey;
  tashaSecondaryAb: AbilityKey;
  tashaThirdAb: AbilityKey;
  raceChoicePick: AbilityKey[];
  subraceChoicePick: AbilityKey[];
  extendedContentEnabled: boolean;
  unrestrictedClassRace: boolean;
}

export function WizardStepIdentity({
  state,
  onChange,
}: {
  state: WizardIdentityState;
  onChange: (patch: Partial<WizardIdentityState>) => void;
}) {
  const visibleRaces = RACES_DATA.races.filter((r) => state.extendedContentEnabled || !r.extendedOnly);
  const selectedRace = getRaceById(state.raceId) ?? visibleRaces[0];
  const visibleSubraces = (selectedRace?.subraces ?? []).filter(
    (s) => state.extendedContentEnabled || !s.extendedOnly
  );
  const visibleHeritages = RACES_DATA.specialHeritages.filter(
    (h) => (state.extendedContentEnabled || !h.extendedOnly) && !h.excludedBaseRaces?.includes(selectedRace.id)
  );
  const selectedSub = state.specialHeritageId
    ? undefined
    : visibleSubraces.find((s) => s.id === state.subraceId) ?? visibleSubraces[0];
  const selectedHeritage = state.specialHeritageId
    ? visibleHeritages.find((h) => h.id === state.specialHeritageId)
    : undefined;

  const raceChoiceRule = selectedRace?.asi.choices?.[0];
  const subChoiceRule = (selectedHeritage?.asi ?? selectedSub?.asi)?.choices?.[0];

  const handleRaceSelect = (raceId: string) => {
    const r = getRaceById(raceId);
    if (!r) return;
    const nextSubs = r.subraces.filter((s) => state.extendedContentEnabled || !s.extendedOnly);
    const defaultSub = nextSubs[0]?.id ?? '';
    const rChoice = r.asi.choices?.[0];
    const sChoice = nextSubs[0]?.asi.choices?.[0];
    onChange({
      raceId: r.id,
      subraceId: defaultSub,
      specialHeritageId: '',
      faction: r.availableFactions.includes(state.faction) ? state.faction : r.defaultFaction,
      raceChoicePick: rChoice ? (rChoice.from ?? ABILITIES.slice(0, rChoice.count)).slice(0, rChoice.count) : [],
      subraceChoicePick: sChoice ? (sChoice.from ?? [...ABILITIES]).slice(0, sChoice.count) : [],
    });
  };

  return (
    <div className="space-y-7">
      {/* Name, player, alignment, level */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-[2fr_2fr_1.3fr_0.8fr]">
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-text">Hero name</span>
          <input
            type="text"
            value={state.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="e.g. Thalorien Dawnstrider"
            className="wow-input h-10 w-full px-3 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-text">Player</span>
          <input
            type="text"
            value={state.playerName}
            onChange={(e) => onChange({ playerName: e.target.value })}
            placeholder="Your name (optional)"
            className="wow-input h-10 w-full px-3 text-sm"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-text">Alignment</span>
          <select
            value={state.alignment}
            onChange={(e) => onChange({ alignment: e.target.value })}
            className="wow-input h-10 w-full px-2.5 text-sm"
          >
            {ALIGNMENT_OPTIONS.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-xs font-medium text-text">Starting level</span>
          <input
            type="number"
            min={1}
            max={20}
            value={state.startingLevel}
            onChange={(e) => onChange({ startingLevel: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
            className="wow-input h-10 w-full px-3 text-sm"
          />
        </label>
      </div>

      {/* Faction */}
      <section className="space-y-3.5">
        <h3 className="sheet-section-title">Faction</h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {(
            [
              { id: 'alliance', name: 'Alliance', sub: 'For the Alliance' },
              { id: 'horde', name: 'Horde', sub: 'For the Horde' },
              { id: 'neutral', name: 'Neutral', sub: 'Unaligned' },
            ] as { id: FactionId; name: string; sub: string }[]
          ).map((fac) => {
            const crest = FACTION_CREST_PATHS[fac.id];
            const active = state.faction === fac.id;
            return (
              <button
                key={fac.id}
                type="button"
                aria-pressed={active}
                onClick={() => onChange({ faction: fac.id })}
                className={`flex items-center gap-3 rounded-md border-[1.5px] px-3.5 py-3 text-left transition ${
                  active ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                }`}
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-2">
                  {crest && <CrestImage relPath={crest} fallbackKey="neutral" alt="" className="h-6 w-6 object-contain" />}
                </span>
                <span>
                  <span className="block text-[13px] font-semibold text-text">{fac.name}</span>
                  <span className="block text-[11px] text-text-muted">{fac.sub}</span>
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Race */}
      <section className="space-y-3.5">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <h3 className="sheet-section-title">Race</h3>
          <div className="flex-1" />
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-muted">
            <input
              type="checkbox"
              role="switch"
              checked={state.extendedContentEnabled}
              onChange={(e) => onChange({ extendedContentEnabled: e.target.checked })}
              className="accent-accent"
            />
            Extended CoA (v1.9 / v2.0)
          </label>
          <label
            className="inline-flex cursor-pointer items-center gap-2 text-xs text-text-muted"
            title="Assign racial ability bonuses freely instead of fixed racial scores"
          >
            <input
              type="checkbox"
              checked={state.useTashaCustomOrigin}
              onChange={(e) => onChange({ useTashaCustomOrigin: e.target.checked })}
              className="accent-accent"
            />
            Flexible bonuses
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          {visibleRaces.map((r) => {
            const selected = r.id === selectedRace.id;
            const traitLine = r.traits
              .slice(0, 2)
              .map((t) => t.name)
              .join(' · ');
            return (
              <button
                key={r.id}
                type="button"
                aria-pressed={selected}
                data-theme={getAutoThemeForCharacter({ raceId: r.id, faction: state.faction })}
                onClick={() => handleRaceSelect(r.id)}
                className={`overflow-hidden rounded-md border-[1.5px] text-left transition ${
                  selected ? 'border-accent' : 'border-border hover:border-border-strong'
                }`}
              >
                <span className="flex items-center gap-2.5 border-b-2 border-race-trim bg-race-banner px-3 py-2 text-race-on-banner">
                  <span className="nameplate-gem" aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate font-display text-sm font-bold tracking-wide" style={{ fontVariant: 'small-caps' }}>
                    {r.id === 'undead' ? 'Undead (Forsaken)' : r.name}
                  </span>
                  {selected && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                </span>
                <span className="block truncate bg-surface px-3 py-2 text-[11px] text-text-muted">
                  {traitLine || `${r.baseSpeed} ft`}
                  {r.extendedOnly ? ' · v1.9' : ''}
                </span>
              </button>
            );
          })}
        </div>
        <div className="text-[11px] text-text-muted">
          {selectedRace.name}: speed {selectedRace.baseSpeed} ft · {selectedRace.size} {selectedRace.creatureTypes.join('/')}
        </div>
      </section>

      {/* Subrace vs Universal Special Heritage */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="sheet-card rounded-lg p-3">
          <label className="mb-1 block text-[11px] font-bold uppercase text-ink-muted">
            Subrace / Clan / Kingdom
          </label>
          <select
            value={state.specialHeritageId ? '' : selectedSub?.id ?? ''}
            onChange={(e) => {
              const subId = e.target.value;
              const sub = visibleSubraces.find((s) => s.id === subId);
              const sChoice = sub?.asi.choices?.[0];
              onChange({
                subraceId: subId,
                specialHeritageId: '',
                subraceChoicePick: sChoice ? (sChoice.from ?? [...ABILITIES]).slice(0, sChoice.count) : [],
              });
            }}
            className="w-full rounded border border-border-subtle bg-canvas px-2.5 py-1.5 text-xs font-semibold text-ink"
          >
            {visibleSubraces.length === 0 && <option value="">Standard {selectedRace.name}</option>}
            {visibleSubraces.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id === 'frostborn_clan_dwarf'
                  ? 'Frostborn Clan Dwarf — Dwarf Subrace'
                  : s.name}
                {s.extendedOnly ? ' (Extended)' : ''}
              </option>
            ))}
          </select>
          <p className="mt-1.5 text-[11px] text-ink-secondary">
            Traits: {(selectedSub?.traits ?? []).map((t) => t.name).join(', ') || 'Core racial heritage'}
          </p>
        </div>

        <div className="sheet-card rounded-lg p-3">
          <label className="mb-1 block text-[11px] font-bold uppercase text-ink-muted">
            Universal Special Heritage (Replaces Subrace)
          </label>
          <select
            value={state.specialHeritageId}
            onChange={(e) => {
              const hid = e.target.value;
              const h = visibleHeritages.find((x) => x.id === hid);
              const hChoice = h?.asi.choices?.[0];
              onChange({
                specialHeritageId: hid,
                subraceChoicePick: hChoice ? (hChoice.from ?? [...ABILITIES]).slice(0, hChoice.count) : [],
              });
            }}
            className="w-full rounded border border-border-subtle bg-canvas px-2.5 py-1.5 text-xs font-semibold text-ink"
          >
            <option value="">None (Use Base Subrace)</option>
            {visibleHeritages.map((h) => {
              const label =
                h.id === 'frostborn'
                  ? 'Frostborn — Special Heritage (Any Race)'
                  : h.id === 'undead'
                    ? 'Undead — Special Heritage (Risen)'
                    : `${h.name} — Special Heritage`;
              return (
                <option key={h.id} value={h.id}>
                  {label}
                  {h.extendedOnly ? ' (Extended)' : ''}
                </option>
              );
            })}
          </select>
          <p className="mt-1.5 text-[11px] text-ink-secondary">
            {selectedHeritage
              ? `Active: ${selectedHeritage.name} (${selectedHeritage.traits.map((t) => t.name).join(', ')})`
              : 'Choose Frostborn (Special Heritage), Undead (Risen Heritage), Felsworn, Lightforged, or Voidwarped.'}
          </p>
        </div>
      </div>

      {/* ASI Configuration */}
      <div className="sheet-card rounded-lg p-3">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase text-ink-muted">
            Racial &amp; Heritage Ability Score Increases
          </span>
          {state.useTashaCustomOrigin && (
            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => onChange({ tashaPattern: '2_1' })}
                className={
                  state.tashaPattern === '2_1'
                    ? 'wow-btn-primary text-xs font-bold'
                    : 'wow-btn-secondary text-xs font-semibold'
                }
              >
                +2 / +1
              </button>
              <button
                type="button"
                onClick={() => onChange({ tashaPattern: '1_1_1' })}
                className={
                  state.tashaPattern === '1_1_1'
                    ? 'wow-btn-primary text-xs font-bold'
                    : 'wow-btn-secondary text-xs font-semibold'
                }
              >
                +1 / +1 / +1
              </button>
            </div>
          )}
        </div>

        {state.useTashaCustomOrigin ? (
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <label className="flex items-center gap-1.5">
              <span className="font-bold text-ink">{state.tashaPattern === '2_1' ? '+2:' : '+1 (A):'}</span>
              <select
                value={state.tashaPrimaryAb}
                onChange={(e) => onChange({ tashaPrimaryAb: e.target.value as AbilityKey })}
                className="rounded border border-border-subtle bg-canvas px-2 py-1 font-semibold text-ink"
              >
                {ABILITIES.map((ab) => (
                  <option key={ab} value={ab}>{ABILITY_LABELS[ab]}</option>
                ))}
              </select>
            </label>
            <label className="flex items-center gap-1.5">
              <span className="font-bold text-ink">+1 (B):</span>
              <select
                value={state.tashaSecondaryAb}
                onChange={(e) => onChange({ tashaSecondaryAb: e.target.value as AbilityKey })}
                className="rounded border border-border-subtle bg-canvas px-2 py-1 font-semibold text-ink"
              >
                {ABILITIES.filter((ab) => ab !== state.tashaPrimaryAb).map((ab) => (
                  <option key={ab} value={ab}>{ABILITY_LABELS[ab]}</option>
                ))}
              </select>
            </label>
            {state.tashaPattern === '1_1_1' && (
              <label className="flex items-center gap-1.5">
                <span className="font-bold text-ink">+1 (C):</span>
                <select
                  value={state.tashaThirdAb}
                  onChange={(e) => onChange({ tashaThirdAb: e.target.value as AbilityKey })}
                  className="rounded border border-border-subtle bg-canvas px-2 py-1 font-semibold text-ink"
                >
                  {ABILITIES.filter((ab) => ab !== state.tashaPrimaryAb && ab !== state.tashaSecondaryAb).map((ab) => (
                    <option key={ab} value={ab}>{ABILITY_LABELS[ab]}</option>
                  ))}
                </select>
              </label>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-4 text-xs text-ink-secondary">
            {selectedRace.asi.fixed && (
              <span>
                Base Race Fixed:{' '}
                <strong className="text-ink">
                  {Object.entries(selectedRace.asi.fixed).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(', ')}
                </strong>
              </span>
            )}
            {(selectedHeritage?.asi.fixed || selectedSub?.asi.fixed) && (
              <span>
                Subrace/Heritage Fixed:{' '}
                <strong className="text-ink">
                  {Object.entries((selectedHeritage?.asi.fixed ?? selectedSub?.asi.fixed)!).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(', ')}
                </strong>
              </span>
            )}
            {raceChoiceRule && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span>Pick {raceChoiceRule.count} (+{raceChoiceRule.amount}):</span>
                {Array.from({ length: raceChoiceRule.count }).map((_, idx) => (
                  <select
                    key={idx}
                    value={state.raceChoicePick[idx] ?? 'str'}
                    onChange={(e) => {
                      const next = [...state.raceChoicePick];
                      next[idx] = e.target.value as AbilityKey;
                      onChange({ raceChoicePick: next });
                    }}
                    className="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-semibold text-ink"
                  >
                    {(raceChoiceRule.from ?? [...ABILITIES]).map((ab) => (
                      <option key={ab} value={ab}>{ab.toUpperCase()}</option>
                    ))}
                  </select>
                ))}
              </div>
            )}
            {subChoiceRule && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span>Subrace Pick {subChoiceRule.count} (+{subChoiceRule.amount}):</span>
                {Array.from({ length: subChoiceRule.count }).map((_, idx) => (
                  <select
                    key={idx}
                    value={state.subraceChoicePick[idx] ?? (subChoiceRule.from?.[0] ?? 'str')}
                    onChange={(e) => {
                      const next = [...state.subraceChoicePick];
                      next[idx] = e.target.value as AbilityKey;
                      onChange({ subraceChoicePick: next });
                    }}
                    className="rounded border border-border-subtle bg-canvas px-1.5 py-0.5 font-semibold text-ink"
                  >
                    {(subChoiceRule.from ?? [...ABILITIES]).map((ab) => (
                      <option key={ab} value={ab}>{ab.toUpperCase()}</option>
                    ))}
                  </select>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
