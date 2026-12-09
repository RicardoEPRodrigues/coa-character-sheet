import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ABILITIES, type CharacterState, type FactionId, type ThemeMode } from '../../types/index.js';
import { computeCharacterStats, getBackgroundById, getClassById } from '../../engine/index.js';
import {
  getAutoThemeForCharacter,
  getThemeMeta,
  THEME_REGISTRY,
  THEME_VARIANT_REGISTRY,
} from '../../themes/themeRegistry.js';
import { formatSigned, getCharacterSubraceLabel } from '../shared/sheetUtils.js';

function GlanceTile({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <div className="rounded-md border border-border bg-surface px-3 py-2.5">
      <div className="tile-label">{label}</div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="text-2xl font-bold text-text">{value}</span>
        {hint && <span className="truncate text-[11px] text-text-muted">{hint}</span>}
      </div>
    </div>
  );
}

function rechargeLabel(recharge: string): string {
  if (recharge === 'short') return 'short rest';
  if (recharge === 'long') return 'long rest';
  if (recharge === 'short_or_long') return 'short or long rest';
  return recharge.replace(/_/g, ' ');
}

export function WizardStepSummary({ draft }: { draft: CharacterState }) {
  const derived = computeCharacterStats(draft);
  const primary = draft.classes[0];
  const cls = primary ? getClassById(primary.classId) : undefined;
  const spec = cls?.specializations.find((s) => s.id === primary?.specializationId);
  const bgName =
    draft.backgroundId === 'custom'
      ? draft.customBackground?.name
      : draft.backgroundId
        ? getBackgroundById(draft.backgroundId)?.name.replace(/\s*\(.*\)$/, '')
        : undefined;
  const lineage = [getCharacterSubraceLabel(draft), cls ? `${cls.name} ${primary?.level ?? 1}` : undefined, spec?.name, bgName].filter(
    (x): x is string => Boolean(x)
  );

  return (
    <div className="space-y-6">
      <div className="nameplate hero-nameplate">
        <div className="flex items-center gap-4">
          <span className="nameplate-gem" aria-hidden="true" />
          <span className="nameplate-rule" aria-hidden="true" />
          <span className="nameplate-name hero-name text-race-on-banner">{draft.name || 'Unnamed Champion'}</span>
          <span className="nameplate-rule" aria-hidden="true" />
          <span className="nameplate-gem" aria-hidden="true" />
        </div>
        <div className="hero-lineage">
          {lineage.map((part, i) => (
            <span key={`${part}-${i}`} className="flex items-center gap-3">
              {i > 0 && <span aria-hidden="true">·</span>}
              {part}
            </span>
          ))}
        </div>
      </div>

      <section className="space-y-3">
        <h3 className="sheet-section">Final ability scores</h3>
        <div className="grid grid-cols-3 gap-3 md:grid-cols-6">
          {ABILITIES.map((ab) => (
            <div key={ab} className="rounded-md border border-border bg-surface px-2 py-3 text-center">
              <div className="tile-label">{ab.toUpperCase()}</div>
              <div className="mt-1 text-[28px] font-bold leading-none text-text">{formatSigned(derived.modifiers[ab])}</div>
              <span className="mt-2 inline-block rounded-full bg-surface-2 px-2.5 py-0.5 text-[11px] font-semibold text-text-muted">
                {derived.abilities[ab]}
              </span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="sheet-section">At a glance</h3>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <GlanceTile
            label="Max HP"
            value={derived.maxHp}
            hint={cls ? `d${cls.hitDie}${formatSigned(derived.modifiers.con)}` : undefined}
          />
          <GlanceTile label="Armor class" value={derived.armorClass} hint={derived.acFormulaUsed} />
          <GlanceTile label="Initiative" value={formatSigned(derived.initiative)} hint="DEX" />
          <GlanceTile label="Speed" value={derived.speeds.walk} hint="ft." />
          <GlanceTile label="Proficiency" value={formatSigned(derived.proficiencyBonus)} />
          <GlanceTile label="Passive perc." value={derived.passivePerception} />
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <section className="space-y-2">
          <h4 className="tile-label">Attacks</h4>
          {derived.weaponAttacks.length === 0 ? (
            <p className="text-[13px] text-text-muted">Unarmed strikes and spells only.</p>
          ) : (
            derived.weaponAttacks.map((a) => (
              <div
                key={a.instanceId}
                className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3.5 py-2.5 text-[13px]"
              >
                <span className="truncate font-semibold text-text">{a.name}</span>
                <span className="shrink-0 font-semibold text-accent-text">
                  {formatSigned(a.attackBonus)} · {a.damageExpression}
                </span>
              </div>
            ))
          )}
        </section>
        <section className="space-y-2">
          <h4 className="tile-label">Pools &amp; features</h4>
          {derived.resourcePools.length === 0 ? (
            <p className="text-[13px] text-text-muted">No limited-use pools at level 1.</p>
          ) : (
            derived.resourcePools.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between gap-3 rounded-md border border-border bg-surface px-3.5 py-2.5 text-[13px]"
              >
                <span className="truncate font-semibold text-text">{p.name}</span>
                <span className="shrink-0 font-semibold text-accent-text">
                  {p.kind === 'pool_hp' ? `${p.max} HP` : `${p.max}${p.dieSize ? ` ${p.dieSize}` : ''} / ${rechargeLabel(p.recharge)}`}
                </span>
              </div>
            ))
          )}
        </section>
      </div>
    </div>
  );
}

/** Aside panel on the summary step: faction frame + nameplate colours for the new hero. */
export function WizardThemePanel({
  draft,
  factionFrame,
  onChangeFactionFrame,
  selectedThemeId,
  themeMode,
  onChangeTheme,
}: {
  draft: CharacterState;
  factionFrame: FactionId;
  onChangeFactionFrame: (f: FactionId) => void;
  selectedThemeId: string;
  themeMode: ThemeMode;
  onChangeTheme: (themeId: string, mode: ThemeMode) => void;
}) {
  const [showAll, setShowAll] = useState(false);
  const autoId = getAutoThemeForCharacter(draft);
  const quick = [
    { id: autoId, label: getThemeMeta(autoId).name, auto: true },
    { id: 'base-simple', label: 'Plain', auto: false },
  ].filter((o, i, arr) => arr.findIndex((x) => x.id === o.id) === i);
  const all = [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY];

  return (
    <div className="space-y-3 rounded-md border border-border bg-surface px-4 py-3.5">
      <h3 className="sheet-section-title">Sheet theme</h3>
      <div className="space-y-1.5">
        <span className="block text-xs text-text-muted">Faction frame</span>
        <div className="seg flex" role="group" aria-label="Faction frame">
          {(['neutral', 'alliance', 'horde'] as const).map((f) => (
            <button
              key={f}
              type="button"
              aria-pressed={factionFrame === f}
              onClick={() => onChangeFactionFrame(f)}
              className="seg-item flex-1 capitalize"
            >
              {f}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-1.5">
        <span className="block text-xs text-text-muted">Nameplate colors</span>
        <div className="grid grid-cols-4 gap-2">
          {quick.map((o) => {
            const selected = o.auto ? themeMode === 'auto' || selectedThemeId === o.id : selectedThemeId === o.id;
            return (
              <button
                key={o.id}
                type="button"
                aria-pressed={selected}
                aria-label={o.auto ? `${o.label} (match race)` : o.label}
                onClick={() => onChangeTheme(o.id, o.auto ? 'auto' : 'manual')}
                className="space-y-1 text-center"
              >
                <span
                  data-theme={o.id}
                  className={`flex h-7 items-center justify-center rounded border-y-2 border-race-trim bg-race-banner ${
                    selected ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''
                  }`}
                >
                  <span className="nameplate-gem" />
                </span>
                <span className={`block truncate text-[10px] ${selected ? 'font-semibold text-text' : 'text-text-muted'}`}>
                  {o.label}
                </span>
              </button>
            );
          })}
          {!quick.some((o) => o.id === selectedThemeId) && (
            <span className="space-y-1 text-center">
              <span
                data-theme={selectedThemeId}
                className="flex h-7 items-center justify-center rounded border-y-2 border-race-trim bg-race-banner ring-2 ring-accent ring-offset-1 ring-offset-surface"
              >
                <span className="nameplate-gem" />
              </span>
              <span className="block truncate text-[10px] font-semibold text-text">{getThemeMeta(selectedThemeId).name}</span>
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowAll((v) => !v)}
          aria-expanded={showAll}
          className="flex items-center gap-1 text-xs text-accent-text"
        >
          More colors <ChevronDown className={`h-3 w-3 transition ${showAll ? 'rotate-180' : ''}`} />
        </button>
        {showAll && (
          <div className="grid max-h-40 grid-cols-5 gap-1.5 overflow-y-auto pr-1">
            {all.map((t) => (
              <button
                key={t.id}
                type="button"
                data-theme={t.id}
                title={t.name}
                aria-label={t.name}
                aria-pressed={selectedThemeId === t.id}
                onClick={() => onChangeTheme(t.id, 'manual')}
                className={`flex h-6 items-center justify-center rounded border-y-2 border-race-trim bg-race-banner ${
                  selectedThemeId === t.id ? 'ring-2 ring-accent ring-offset-1 ring-offset-surface' : ''
                }`}
              >
                <span className="nameplate-gem" />
              </button>
            ))}
          </div>
        )}
      </div>
      <p className="text-[11px] leading-relaxed text-text-muted">
        Light, dark or system mode is an app-wide setting in the Theme menu.
      </p>
    </div>
  );
}
