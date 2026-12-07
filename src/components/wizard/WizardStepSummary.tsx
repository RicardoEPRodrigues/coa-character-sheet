import { ABILITIES, type CharacterState, type ThemeMode } from '../../types/index.js';
import { computeCharacterStats } from '../../engine/index.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { getClassCrestRelPath, getRaceCrestRelPath } from '../../themes/assetResolver.js';
import {
  getAutoThemeForCharacter,
  getThemeMeta,
  THEME_REGISTRY,
  THEME_VARIANT_REGISTRY,
} from '../../themes/themeRegistry.js';
import { formatSigned, getCharacterClassLabel, getCharacterSubraceLabel } from '../shared/sheetUtils.js';

export function WizardStepSummary({
  draft,
  selectedThemeId,
  themeMode,
  onChangeTheme,
}: {
  draft: CharacterState;
  selectedThemeId: string;
  themeMode: ThemeMode;
  onChangeTheme: (themeId: string, mode: ThemeMode) => void;
}) {
  const derived = computeCharacterStats(draft);
  const themeMeta = getThemeMeta(selectedThemeId);
  const raceCrest = getRaceCrestRelPath(draft.raceId, draft.subraceId, draft.specialHeritageId);
  const classCrest = getClassCrestRelPath(draft.classes[0]?.classId ?? 'warrior');

  return (
    <div className="space-y-4">
      {/* Live Theme Banner Preview */}
      <div
        data-theme={selectedThemeId}
        className="sheet-paper overflow-hidden rounded-lg p-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border-2 border-banner-trim bg-banner px-4 py-3 text-banner-ink">
          <div className="flex items-center gap-3">
            <CrestImage
              relPath={raceCrest}
              fallbackKey={draft.raceId === 'blood_elf' ? 'blood_elf' : draft.raceId === 'dracthyr' ? 'evoker' : 'default'}
              alt={draft.raceId}
              className="h-12 w-12 shrink-0 object-contain"
            />
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-banner-muted">
                CHAMPIONS OF AZEROTH · CHARACTER PREVIEW
              </div>
              <h3 className="font-sheet-serif text-xl font-bold uppercase tracking-wide">
                {draft.name || 'Unnamed Champion'}
              </h3>
              <p className="text-xs opacity-90">
                {getCharacterSubraceLabel(draft)} · {getCharacterClassLabel(draft)} · <span className="capitalize">{draft.faction}</span>
              </p>
            </div>
          </div>

          <CrestImage
            relPath={classCrest}
            fallbackKey={draft.classes[0]?.classId === 'evoker' ? 'evoker' : 'default'}
            alt="Class crest"
            className="h-11 w-11 shrink-0 object-contain opacity-90"
          />
        </div>

        {/* Computed Stats Strip */}
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          <div className="sheet-card rounded p-2 text-center">
            <div className="text-[10px] font-bold uppercase text-ink-muted">Max HP</div>
            <div className="font-sheet-serif text-lg font-bold text-ink">{derived.maxHp}</div>
          </div>
          <div className="sheet-card rounded p-2 text-center">
            <div className="text-[10px] font-bold uppercase text-ink-muted">Armor Class</div>
            <div className="font-sheet-serif text-lg font-bold text-ink">{derived.armorClass}</div>
          </div>
          <div className="sheet-card rounded p-2 text-center">
            <div className="text-[10px] font-bold uppercase text-ink-muted">Initiative</div>
            <div className="font-sheet-serif text-lg font-bold text-ink">{formatSigned(derived.initiative)}</div>
          </div>
          <div className="sheet-card rounded p-2 text-center">
            <div className="text-[10px] font-bold uppercase text-ink-muted">Speed</div>
            <div className="font-sheet-serif text-lg font-bold text-ink">{derived.speeds.walk} ft</div>
          </div>
          <div className="sheet-card rounded p-2 text-center">
            <div className="text-[10px] font-bold uppercase text-ink-muted">Proficiency</div>
            <div className="font-sheet-serif text-lg font-bold text-ink">+{derived.proficiencyBonus}</div>
          </div>
          <div className="sheet-card rounded p-2 text-center">
            <div className="text-[10px] font-bold uppercase text-ink-muted">Passive Perc</div>
            <div className="font-sheet-serif text-lg font-bold text-ink">{derived.passivePerception}</div>
          </div>
        </div>

        {/* Ability Scores + Resource Pools */}
        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="sheet-card rounded p-2.5">
            <div className="mb-1.5 text-[10px] font-bold uppercase text-ink-muted">Final Ability Scores</div>
            <div className="grid grid-cols-6 gap-1 text-center">
              {ABILITIES.map((ab) => (
                <div key={ab} className="rounded border border-border-subtle bg-canvas py-1">
                  <div className="text-[9px] font-bold uppercase text-ink-muted">{ab}</div>
                  <div className="font-sheet-serif text-sm font-bold text-ink">{formatSigned(derived.modifiers[ab])}</div>
                  <div className="text-[10px] text-ink-secondary">{derived.abilities[ab]}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="sheet-card rounded p-2.5 text-xs text-ink-secondary">
            <div className="mb-1 text-[10px] font-bold uppercase text-ink-muted">Resources &amp; Attacks</div>
            <div><strong>Pools:</strong> {derived.resourcePools.map((p) => `${p.name} (${p.max})`).join(', ') || 'None'}</div>
            <div className="mt-1"><strong>Attacks:</strong> {derived.weaponAttacks.map((a) => `${a.name} (${formatSigned(a.attackBonus)}, ${a.damageExpression})`).join(' · ') || 'Unarmed / Spells'}</div>
          </div>
        </div>
      </div>

      {/* Theme Selection Control */}
      <div className="sheet-card flex flex-wrap items-center justify-between gap-3 rounded-lg p-3">
        <div>
          <div className="text-xs font-bold uppercase text-ink">Profile Sheet Theme</div>
          <div className="text-[11px] text-ink-secondary">
            Active Preview: <strong>{themeMeta.name}</strong> ({themeMode === 'auto' ? 'Auto-matched to Race' : 'Manually locked'})
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedThemeId}
            onChange={(e) => onChangeTheme(e.target.value, 'manual')}
            className="rounded border border-border-strong bg-canvas px-2.5 py-1 text-xs font-semibold text-ink"
          >
            <optgroup label="Base Simple &amp; Playable Races (17)">
              {THEME_REGISTRY.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.group})
                </option>
              ))}
            </optgroup>
            <optgroup label="Subrace &amp; Special Heritage Variants">
              {THEME_VARIANT_REGISTRY.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name} (variant)
                </option>
              ))}
            </optgroup>
          </select>
          <button
            type="button"
            onClick={() => onChangeTheme(getAutoThemeForCharacter(draft), 'auto')}
            className={
              themeMode === 'auto'
                ? 'wow-btn-primary text-xs font-bold'
                : 'wow-btn-secondary text-xs font-semibold'
            }
          >
            Auto-Match Race / Variant
          </button>
        </div>
      </div>
    </div>
  );
}
