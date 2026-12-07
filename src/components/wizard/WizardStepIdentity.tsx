import { ABILITIES, ABILITY_LABELS, type AbilityKey, type FactionId } from '../../types/index.js';
import { getRaceById, RACES_DATA } from '../../engine/index.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { FACTION_CREST_PATHS, getRaceCrestRelPath } from '../../themes/assetResolver.js';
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
    <div className="space-y-4">
      {/* Row 1: Name, Player, Alignment, Level */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-ink-muted">Character Name</label>
          <input
            type="text"
            value={state.name}
            onChange={(e) => onChange({ name: e.target.value })}
            placeholder="e.g. Thalorien Dawnstrider"
            className="w-full rounded border border-border-strong bg-surface px-2.5 py-1.5 text-sm font-semibold text-ink focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-ink-muted">Player Name</label>
          <input
            type="text"
            value={state.playerName}
            onChange={(e) => onChange({ playerName: e.target.value })}
            placeholder="Adventurer"
            className="w-full rounded border border-border-strong bg-surface px-2.5 py-1.5 text-sm text-ink focus:outline-none"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-ink-muted">Alignment</label>
          <select
            value={state.alignment}
            onChange={(e) => onChange({ alignment: e.target.value })}
            className="w-full rounded border border-border-strong bg-surface px-2.5 py-1.5 text-sm text-ink focus:outline-none"
          >
            {ALIGNMENT_OPTIONS.map((a) => (
              <option key={a} value={a}>{a}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-bold uppercase text-ink-muted">Starting Level</label>
          <input
            type="number"
            min={1}
            max={20}
            value={state.startingLevel}
            onChange={(e) => onChange({ startingLevel: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
            className="w-full rounded border border-border-strong bg-surface px-2.5 py-1.5 text-sm font-bold text-ink focus:outline-none"
          />
        </div>
      </div>

      {/* Ruleset & Faction Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border-subtle bg-elevated p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-bold uppercase text-ink-muted">Faction:</span>
          {(['alliance', 'horde', 'neutral'] as FactionId[]).map((fac) => {
            const crest = FACTION_CREST_PATHS[fac];
            const active = state.faction === fac;
            return (
              <button
                key={fac}
                type="button"
                onClick={() => onChange({ faction: fac })}
                className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-bold capitalize transition ${
                  active
                    ? 'border-ornament bg-banner text-banner-ink shadow-xs'
                    : 'border-border-subtle bg-surface text-ink-secondary hover:border-ornament hover:text-ink'
                }`}
              >
                {crest && <CrestImage relPath={crest} fallbackKey="neutral" alt={fac} className="h-4 w-4 object-contain" />}
                <span>{fac}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-ink">
            <input
              type="checkbox"
              checked={state.extendedContentEnabled}
              onChange={(e) => onChange({ extendedContentEnabled: e.target.checked })}
              className="accent-accent"
            />
            <span>Include Extended CoA (v1.9 / v2.0)</span>
          </label>
          <label
            className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-ink"
            title="Assign racial ability bonuses freely instead of fixed racial scores"
          >
            <input
              type="checkbox"
              checked={state.useTashaCustomOrigin}
              onChange={(e) => onChange({ useTashaCustomOrigin: e.target.checked })}
              className="accent-accent"
            />
            <span>Flexible Bonuses</span>
          </label>
        </div>
      </div>

      {/* Race Picker Grid */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Select Race ({visibleRaces.length})
          </span>
          <span className="text-[11px] text-ink-secondary">
            Speed {selectedRace.baseSpeed} ft · {selectedRace.size} {selectedRace.creatureTypes.join('/')}
          </span>
        </div>
        <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
          {visibleRaces.map((r) => {
            const selected = r.id === selectedRace.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => handleRaceSelect(r.id)}
                className={`flex items-center gap-2 rounded-lg border p-2 text-left transition ${
                  selected
                    ? 'border-2 border-ornament bg-banner text-banner-ink ring-1 ring-class-vibrant shadow-xs'
                    : 'border-border-subtle bg-surface text-ink hover:border-ornament'
                }`}
              >
                <CrestImage
                  relPath={getRaceCrestRelPath(r.id)}
                  fallbackKey={r.id === 'blood_elf' ? 'blood_elf' : r.id === 'dracthyr' ? 'evoker' : 'default'}
                  alt={r.name}
                  className="h-8 w-8 shrink-0 object-contain"
                />
                <div className="min-w-0">
                  <div className={`truncate text-xs font-bold ${selected ? 'text-banner-ink' : 'text-ink'}`}>{r.name}</div>
                  <div className={`truncate text-[10px] ${selected ? 'text-banner-muted' : 'text-ink-muted'}`}>
                    {r.id === 'undead'
                      ? `Playable Race · Forsaken · ${r.baseSpeed} ft`
                      : `${r.baseSpeed} ft${r.extendedOnly ? ' · v1.9' : ''}`}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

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
