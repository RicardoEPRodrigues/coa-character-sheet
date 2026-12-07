import { ArrowUpCircle, Pencil, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import {
  SKILLS,
  SKILL_LABELS,
  type CharacterState,
  type DerivedCharacterStats,
  type SkillKey,
} from '../../types/index.js';
import {
  BACKGROUNDS_DATA,
  CLASSES_DATA,
  getItemById,
  getRaceById,
  getSpecialHeritageById,
  RACES_DATA,
} from '../../engine/index.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import {
  FACTION_CREST_PATHS,
  getClassCrestRelPath,
  getRaceCrestRelPath,
  getSpecIconRelPath,
  resolveImageUrl,
  WOW_UI_ASSET_PATHS,
} from '../../themes/assetResolver.js';
import { ALIGNMENT_OPTIONS } from '../shared/sheetUtils.js';
import { BannerCornerFiligree, WowBannerFiligree } from './SheetOrnaments.js';

export function SheetHeader({
  character,
  derived,
  onUpdate,
  onOpenLevelUp,
  onRevertLevel,
}: {
  character: CharacterState;
  derived: DerivedCharacterStats;
  onUpdate: (updater: (prev: CharacterState) => CharacterState) => void;
  onOpenLevelUp?: () => void;
  onRevertLevel?: () => void;
}) {
  const [confirmRevert, setConfirmRevert] = useState(false);
  const [showCustomBgEditor, setShowCustomBgEditor] = useState(false);
  const [bgToolDraft, setBgToolDraft] = useState('');
  const [bgLangDraft, setBgLangDraft] = useState('');
  const primaryClass = character.classes[0];
  const classDef = CLASSES_DATA.find((c) => c.id === primaryClass?.classId) ?? CLASSES_DATA[0];
  const visibleSpecs = classDef.specializations.filter(
    (s) => character.extendedContentEnabled || !s.extendedOnly || s.id === primaryClass?.specializationId
  );
  const raceDef = getRaceById(character.raceId) ?? RACES_DATA.races[0];
  const visibleSubraces = raceDef.subraces.filter(
    (s) => character.extendedContentEnabled || !s.extendedOnly || s.id === character.subraceId
  );
  const visibleHeritages = RACES_DATA.specialHeritages.filter(
    (h) =>
      (character.extendedContentEnabled || !h.extendedOnly || h.id === character.specialHeritageId) &&
      (!h.excludedBaseRaces?.includes(character.raceId) || h.id === character.specialHeritageId)
  );
  const raceCrest = getRaceCrestRelPath(
    character.raceId,
    character.subraceId,
    character.specialHeritageId
  );
  const baseRaceCrest = getRaceCrestRelPath(character.raceId);
  const factionCrest = FACTION_CREST_PATHS[character.faction];
  const specIcon = getSpecIconRelPath(primaryClass?.specializationId, classDef.id);

  const stdWeight = character.inventory.reduce((sum, entry) => {
    const item = getItemById(entry.itemId);
    return sum + (item?.weightLb ?? 1) * entry.quantity;
  }, 0);
  const customWeight = (character.customItems ?? []).reduce(
    (sum, item) => sum + item.weightLb * item.quantity,
    0
  );
  const totalWeightLb = stdWeight + customWeight;

  return (
    <div className="sheet-header-grid">
      {/* Left: Ornate Hero Name Banner with Framed Portrait Medallion */}
      <div className="relative flex flex-col justify-between overflow-hidden rounded-lg border-2 border-ornament bg-banner px-4 py-3 text-banner-ink shadow-md">
        <BannerCornerFiligree />
        <WowBannerFiligree />

        <div className="pointer-events-none absolute -right-2 top-1/2 -translate-y-1/2 opacity-[var(--watermark-opacity)]">
          <CrestImage
            relPath={raceCrest}
            fallbackKey={character.raceId === 'blood_elf' ? 'blood_elf' : character.raceId === 'dracthyr' ? 'evoker' : 'default'}
            alt=""
            className="h-28 w-28 object-contain"
          />
        </div>

        <div className="relative z-10 flex items-center gap-4 rounded border border-ornament/60 px-3 py-2.5">
          <div className="relative flex h-[104px] w-[104px] shrink-0 items-center justify-center">
            <img
              src={resolveImageUrl(WOW_UI_ASSET_PATHS.portraitRing)}
              alt=""
              aria-hidden="true"
              className="grimoire-only pointer-events-none absolute inset-0 z-0 h-full w-full object-contain"
            />
            <div className="relative z-10 flex h-[70px] w-[70px] items-center justify-center overflow-hidden rounded-full border-2 border-ornament bg-chrome shadow-inner">
              {character.portraitDataUrl ? (
                <img src={character.portraitDataUrl} alt={character.name} className="h-full w-full object-cover" />
              ) : (
                <CrestImage
                  relPath={raceCrest}
                  fallbackKey={character.raceId === 'blood_elf' ? 'blood_elf' : character.raceId === 'dracthyr' ? 'evoker' : 'default'}
                  alt={character.raceId}
                  className="h-14 w-14 object-contain"
                />
              )}
            </div>
            <span
              title={`Total Level ${derived.totalLevel}`}
              className="wow-level-orb font-sheet-serif wow-text-shadow absolute -bottom-0.5 -right-0.5 z-20 flex h-9 min-w-9 items-center justify-center rounded-full border-2 border-ornament px-1.5 text-sm font-extrabold leading-none text-banner-ink ring-2 ring-chrome/90"
            >
              {derived.totalLevel}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="wow-text-shadow flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-banner-ink/90">
              <span className="inline-block h-2 w-2 rounded-full bg-jewel ring-1 ring-ornament" />
              <span>CHAMPIONS OF AZEROTH · CHARACTER SHEET</span>
            </div>
            <input
              type="text"
              value={character.name}
              onChange={(e) => onUpdate((prev) => ({ ...prev, name: e.target.value }))}
              className="font-sheet-serif wow-text-shadow mt-0.5 w-full bg-transparent text-2xl font-bold uppercase tracking-wide text-banner-ink placeholder-banner-ink/60 focus:outline-none xl:text-[28px]"
              placeholder="CHARACTER NAME"
            />
            <div className="wow-text-shadow mt-1 flex flex-wrap items-center justify-between gap-x-3 gap-y-0.5 text-sm text-banner-ink/90">
              <span className="inline-flex items-center gap-1.5">
                {factionCrest && (
                  <CrestImage relPath={factionCrest} fallbackKey="neutral" alt={character.faction} className="h-4 w-4 object-contain" />
                )}
                <span className="capitalize">{character.faction}</span>
                <span>· {derived.size} {derived.creatureTypes.join('/')}</span>
              </span>
              <span>Carry: {Math.round(totalWeightLb * 10) / 10} lb</span>
            </div>
          </div>
        </div>
      </div>

      {/* Right: Spacious 2-Tier Metadata Box (Zero Truncated Dropdowns) */}
      <div className="sheet-card rounded-lg p-4 space-y-2.5">
        {/* Row 1: Dedicated spacious blocks for Class/Spec/Level and Race/Subrace/Heritage */}
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {/* Class, Level & Specialization Block */}
          <div className="rounded-md border border-border-subtle border-l-[3px] border-l-class-vibrant bg-canvas/75 px-3 py-2">
            <div className="flex flex-wrap items-center gap-2">
              <CrestImage
                relPath={getClassCrestRelPath(classDef.id)}
                fallbackKey={classDef.id === 'evoker' ? 'evoker' : 'default'}
                alt={classDef.name}
                className="h-5 w-5 shrink-0 object-contain"
              />
              <select
                aria-label="Primary Class"
                value={primaryClass?.classId ?? 'warrior'}
                onChange={(e) => {
                  const nextCls = CLASSES_DATA.find((c) => c.id === e.target.value)!;
                  onUpdate((prev) => ({
                    ...prev,
                    classes: [
                      {
                        ...prev.classes[0],
                        classId: nextCls.id,
                        specializationId: nextCls.specializations[0]?.id,
                      },
                      ...prev.classes.slice(1),
                    ],
                  }));
                }}
                className="min-w-0 flex-1 bg-transparent text-[15px] font-bold text-class-ink focus:outline-none"
              >
                {CLASSES_DATA.filter(
                  (c) => character.extendedContentEnabled || !c.extendedOnly || c.id === primaryClass?.classId
                ).map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>

              <div className="flex shrink-0 items-center gap-1.5">
                <span className="text-xs font-bold uppercase text-ink-muted">Lv.</span>
                <input
                  type="number"
                  aria-label="Class Level"
                  min={1}
                  max={20}
                  value={primaryClass?.level ?? 1}
                  onChange={(e) => {
                    const lvl = Math.max(1, Math.min(20, Number(e.target.value) || 1));
                    onUpdate((prev) => ({
                      ...prev,
                      classes: [{ ...prev.classes[0], level: lvl }, ...prev.classes.slice(1)],
                    }));
                  }}
                  className="wow-input w-14 rounded border border-border-subtle bg-surface px-1.5 py-0.5 text-center text-sm font-bold text-ink"
                />
                {onOpenLevelUp && derived.totalLevel < 20 && (
                  <button
                    type="button"
                    onClick={onOpenLevelUp}
                    title="Open Guided Level-Up Wizard"
                    className="no-print wow-btn-primary inline-flex items-center gap-1 rounded bg-accent px-2.5 py-1 text-[13px] font-bold text-on-accent hover:opacity-90"
                  >
                    <ArrowUpCircle className="h-3.5 w-3.5" />
                    <span>Lvl+</span>
                  </button>
                )}
                {onRevertLevel && character.levelHistory.length > 0 && (
                  confirmRevert ? (
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmRevert(false);
                        onRevertLevel();
                      }}
                      onMouseLeave={() => setConfirmRevert(false)}
                      title="Click again to confirm level revert"
                      className="no-print rounded border border-danger bg-surface px-2 py-1 text-xs font-bold text-danger"
                    >
                      Undo?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmRevert(true)}
                      title={`Revert last level-up (back from Level ${derived.totalLevel})`}
                      className="no-print rounded border border-border-subtle bg-surface p-1 text-ink-muted hover:border-border-strong hover:text-ink"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )
                )}
              </div>
            </div>

            <div className="mt-1.5 flex items-center gap-2 border-t border-border-subtle/75 pt-1.5">
              {specIcon ? (
                <CrestImage
                  relPath={specIcon}
                  fallbackKey={classDef.id === 'evoker' ? 'evoker' : 'default'}
                  alt={primaryClass?.specializationId ?? classDef.name}
                  className="h-4 w-4 shrink-0 rounded-xs object-contain"
                />
              ) : (
                <span className="h-2 w-2 shrink-0 rounded-full bg-class-vibrant" aria-hidden="true" />
              )}
              <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-ink-muted">
                SPEC
              </span>
              <select
                aria-label="Class Specialization"
                value={primaryClass?.specializationId ?? ''}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    classes: [
                      { ...prev.classes[0], specializationId: e.target.value || undefined },
                      ...prev.classes.slice(1),
                    ],
                  }))
                }
                className="w-full min-w-0 flex-1 bg-transparent text-sm font-semibold text-ink-secondary focus:outline-none"
              >
                <option value="">No Specialization</option>
                {visibleSpecs.map((sp) => (
                  <option key={sp.id} value={sp.id}>{sp.name}</option>
                ))}
              </select>
            </div>

            <div className="mt-1 text-xs font-bold uppercase tracking-wider text-class-ink">
              CLASS, LEVEL &amp; SPECIALIZATION
            </div>
          </div>

          {/* Race & Subrace / Special Heritage Block */}
          <div className="rounded-md border border-border-subtle bg-canvas/75 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <CrestImage
                relPath={baseRaceCrest}
                fallbackKey={character.raceId === 'blood_elf' ? 'blood_elf' : character.raceId === 'dracthyr' ? 'evoker' : 'default'}
                alt={raceDef.name}
                className="h-5 w-5 shrink-0 object-contain"
              />
              <select
                aria-label="Character Race"
                value={character.raceId}
                onChange={(e) => {
                  const nr = getRaceById(e.target.value);
                  onUpdate((prev) => {
                    const heritage = getSpecialHeritageById(prev.specialHeritageId);
                    const heritageExcluded = heritage?.excludedBaseRaces?.includes(e.target.value);
                    const visibleSub = nr?.subraces.find(
                      (s) => prev.extendedContentEnabled || !s.extendedOnly
                    );
                    return {
                      ...prev,
                      raceId: e.target.value,
                      subraceId: visibleSub?.id ?? nr?.subraces[0]?.id,
                      ...(heritageExcluded ? { specialHeritageId: undefined } : {}),
                    };
                  });
                }}
                className="min-w-0 flex-1 bg-transparent text-[15px] font-bold text-ink focus:outline-none"
              >
                {RACES_DATA.races.filter(
                  (r) => character.extendedContentEnabled || !r.extendedOnly || r.id === character.raceId
                ).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.id === 'undead' ? 'Undead (Forsaken) · Playable Race' : r.name}
                  </option>
                ))}
              </select>

              <label
                className="inline-flex shrink-0 cursor-pointer items-center gap-1.5 text-xs font-bold text-ink-muted"
                title="Assign racial ability bonuses freely instead of fixed racial scores"
              >
                <input
                  type="checkbox"
                  checked={character.useTashaCustomOrigin}
                  onChange={(e) => onUpdate((prev) => ({ ...prev, useTashaCustomOrigin: e.target.checked }))}
                  className="h-3.5 w-3.5 accent-accent"
                />
                <span>Flexible Bonuses</span>
              </label>
            </div>

            <div className="mt-1.5 flex items-center gap-2 border-t border-border-subtle/75 pt-1.5">
              {raceCrest && raceCrest !== baseRaceCrest && (
                <CrestImage
                  relPath={raceCrest}
                  fallbackKey="default"
                  alt="Heritage crest"
                  className="h-4 w-4 shrink-0 object-contain"
                />
              )}
              <span className="shrink-0 text-xs font-bold uppercase tracking-wider text-ink-muted">
                HERITAGE
              </span>
              <select
                aria-label="Subrace or Special Heritage"
                value={character.specialHeritageId ? `H:${character.specialHeritageId}` : character.subraceId ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val.startsWith('H:')) {
                    onUpdate((prev) => ({ ...prev, specialHeritageId: val.slice(2) }));
                  } else {
                    onUpdate((prev) => ({ ...prev, specialHeritageId: undefined, subraceId: val || undefined }));
                  }
                }}
                className="w-full min-w-0 flex-1 bg-transparent text-sm font-semibold text-ink-secondary focus:outline-none"
              >
                <optgroup label={`${raceDef.name} Subraces`}>
                  {visibleSubraces.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id === 'frostborn_clan_dwarf'
                        ? 'Frostborn Clan Dwarf (Dwarf Subrace)'
                        : s.name}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Special Heritages (Replaces Subrace)">
                  {visibleHeritages.map((h) => {
                    const label =
                      h.id === 'frostborn'
                        ? '★ Frostborn (Special Heritage — Any Race)'
                        : h.id === 'undead'
                          ? '★ Undead (Special Heritage — Risen)'
                          : `★ ${h.name} (Special Heritage)`;
                    return (
                      <option key={h.id} value={`H:${h.id}`}>
                        {label}
                      </option>
                    );
                  })}
                </optgroup>
              </select>
            </div>

            <div className="mt-1 text-xs font-bold uppercase tracking-wider text-ink-muted">
              RACE &amp; SUBRACE / HERITAGE
            </div>
          </div>
        </div>

        {/* Row 2: Secondary Details (Background, Alignment, Faction, Player Name, XP) */}
        <div className="wow-divider-strip grimoire-only w-full" aria-hidden="true" />
        <div className="grid grid-cols-[repeat(auto-fit,minmax(130px,1fr))] gap-x-3.5 gap-y-2.5 pt-1">
          <div className="relative border-b border-border-subtle pb-1">
            <div className="flex items-center gap-1">
              <select
                aria-label="Background"
                value={character.backgroundId ?? ''}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === 'custom') {
                    onUpdate((prev) => ({
                      ...prev,
                      backgroundId: 'custom',
                      customBackground: prev.customBackground ?? {
                        name: 'Custom Background',
                        skillProficiencies: [],
                        toolProficiencies: [],
                        languages: [],
                        featureName: '',
                        featureDescription: '',
                      },
                    }));
                    setShowCustomBgEditor(true);
                  } else {
                    setShowCustomBgEditor(false);
                    onUpdate((prev) => ({ ...prev, backgroundId: val || undefined }));
                  }
                }}
                className="min-w-0 flex-1 bg-transparent text-sm font-bold text-ink focus:outline-none"
              >
                <option value="">Select Background</option>
                {BACKGROUNDS_DATA.map((b) => (
                  <option key={b.id} value={b.id}>{b.name}</option>
                ))}
                <option value="custom">
                  {character.customBackground?.name?.trim()
                    ? `Custom: ${character.customBackground.name.trim()}`
                    : 'Custom Background (5e)'}
                </option>
              </select>
              {character.backgroundId === 'custom' && (
                <button
                  type="button"
                  onClick={() => setShowCustomBgEditor((v) => !v)}
                  title="Configure Custom Background"
                  className="rounded border border-ornament bg-elevated px-1.5 py-0.5 text-xs font-bold text-ink hover:bg-inset"
                >
                  <Pencil className="h-3 w-3" />
                </button>
              )}
            </div>
            <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
              BACKGROUND
            </div>

            {showCustomBgEditor && character.backgroundId === 'custom' && (
              <div
                data-hoa-popover="true"
                className="sheet-card absolute left-0 top-full z-40 mt-2 w-80 space-y-2 rounded-lg p-3 shadow-2xl sm:w-96"
              >
                <div className="flex items-center justify-between border-b border-border-subtle pb-1.5">
                  <span className="font-sheet-serif text-xs font-bold uppercase tracking-wider text-ink">
                    Custom Background (5e)
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCustomBgEditor(false)}
                    className="wow-btn-secondary text-xs font-bold"
                  >
                    Done
                  </button>
                </div>

                <div>
                  <label className="mb-0.5 block text-[11px] font-bold uppercase text-ink-muted">Name</label>
                  <input
                    type="text"
                    value={character.customBackground?.name ?? ''}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        customBackground: {
                          name: e.target.value,
                          skillProficiencies: prev.customBackground?.skillProficiencies ?? [],
                          toolProficiencies: prev.customBackground?.toolProficiencies ?? [],
                          languages: prev.customBackground?.languages ?? [],
                          featureName: prev.customBackground?.featureName ?? '',
                          featureDescription: prev.customBackground?.featureDescription ?? '',
                        },
                      }))
                    }
                    placeholder="e.g. Magister of Dalaran"
                    className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-xs font-semibold text-ink"
                  />
                </div>

                <div>
                  <div className="mb-1 text-[11px] font-bold uppercase text-ink-muted">
                    2 Skill Proficiencies ({character.customBackground?.skillProficiencies?.length ?? 0} / 2)
                  </div>
                  <div className="flex max-h-28 flex-wrap gap-1 overflow-y-auto">
                    {SKILLS.map((sk: SkillKey) => {
                      const picked = character.customBackground?.skillProficiencies?.includes(sk) ?? false;
                      return (
                        <button
                          key={sk}
                          type="button"
                          onClick={() =>
                            onUpdate((prev) => {
                              const cur = prev.customBackground?.skillProficiencies ?? [];
                              if (!picked && cur.length >= 2) return prev;
                              const nextSkills = picked ? cur.filter((s) => s !== sk) : [...cur, sk];
                              return {
                                ...prev,
                                customBackground: {
                                  name: prev.customBackground?.name ?? 'Custom Background',
                                  skillProficiencies: nextSkills,
                                  toolProficiencies: prev.customBackground?.toolProficiencies ?? [],
                                  languages: prev.customBackground?.languages ?? [],
                                  featureName: prev.customBackground?.featureName ?? '',
                                  featureDescription: prev.customBackground?.featureDescription ?? '',
                                },
                              };
                            })
                          }
                          className={`rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                            picked
                              ? 'border-class-vibrant bg-banner font-bold text-banner-ink'
                              : 'border-border-subtle bg-canvas text-ink hover:border-ornament'
                          }`}
                        >
                          {SKILL_LABELS[sk]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[11px] font-bold uppercase text-ink-muted">Tools</label>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={bgToolDraft}
                        onChange={(e) => setBgToolDraft(e.target.value)}
                        placeholder="Add tool..."
                        className="min-w-0 flex-1 rounded border border-border-subtle bg-canvas px-1.5 py-0.5 text-xs text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = bgToolDraft.trim();
                          if (!v) return;
                          onUpdate((prev) => ({
                            ...prev,
                            customBackground: {
                              name: prev.customBackground?.name ?? 'Custom Background',
                              skillProficiencies: prev.customBackground?.skillProficiencies ?? [],
                              toolProficiencies: prev.customBackground?.toolProficiencies?.includes(v)
                                ? prev.customBackground.toolProficiencies
                                : [...(prev.customBackground?.toolProficiencies ?? []), v],
                              languages: prev.customBackground?.languages ?? [],
                              featureName: prev.customBackground?.featureName ?? '',
                              featureDescription: prev.customBackground?.featureDescription ?? '',
                            },
                          }));
                          setBgToolDraft('');
                        }}
                        className="rounded border border-ornament bg-elevated px-1.5 text-xs font-bold text-ink"
                      >
                        +
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {(character.customBackground?.toolProficiencies ?? []).map((t) => (
                        <span key={t} className="inline-flex items-center gap-1 rounded bg-elevated px-1.5 py-0.5 text-[11px] text-ink">
                          {t}
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => ({
                                ...prev,
                                customBackground: {
                                  ...(prev.customBackground ?? { name: 'Custom Background', skillProficiencies: [], toolProficiencies: [], languages: [] }),
                                  toolProficiencies: (prev.customBackground?.toolProficiencies ?? []).filter((x) => x !== t),
                                },
                              }))
                            }
                            className="text-danger"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-0.5 block text-[11px] font-bold uppercase text-ink-muted">Languages</label>
                    <div className="flex gap-1">
                      <input
                        type="text"
                        value={bgLangDraft}
                        onChange={(e) => setBgLangDraft(e.target.value)}
                        placeholder="Add language..."
                        className="min-w-0 flex-1 rounded border border-border-subtle bg-canvas px-1.5 py-0.5 text-xs text-ink"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const v = bgLangDraft.trim();
                          if (!v) return;
                          onUpdate((prev) => ({
                            ...prev,
                            customBackground: {
                              name: prev.customBackground?.name ?? 'Custom Background',
                              skillProficiencies: prev.customBackground?.skillProficiencies ?? [],
                              toolProficiencies: prev.customBackground?.toolProficiencies ?? [],
                              languages: prev.customBackground?.languages?.includes(v)
                                ? prev.customBackground.languages
                                : [...(prev.customBackground?.languages ?? []), v],
                              featureName: prev.customBackground?.featureName ?? '',
                              featureDescription: prev.customBackground?.featureDescription ?? '',
                            },
                          }));
                          setBgLangDraft('');
                        }}
                        className="rounded border border-ornament bg-elevated px-1.5 text-xs font-bold text-ink"
                      >
                        +
                      </button>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-1">
                      {(character.customBackground?.languages ?? []).map((l) => (
                        <span key={l} className="inline-flex items-center gap-1 rounded bg-elevated px-1.5 py-0.5 text-[11px] text-ink">
                          {l}
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate((prev) => ({
                                ...prev,
                                customBackground: {
                                  ...(prev.customBackground ?? { name: 'Custom Background', skillProficiencies: [], toolProficiencies: [], languages: [] }),
                                  languages: (prev.customBackground?.languages ?? []).filter((x) => x !== l),
                                },
                              }))
                            }
                            className="text-danger"
                          >
                            ×
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="space-y-1">
                  <input
                    type="text"
                    value={character.customBackground?.featureName ?? ''}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        customBackground: {
                          ...(prev.customBackground ?? { name: 'Custom Background', skillProficiencies: [], toolProficiencies: [], languages: [] }),
                          featureName: e.target.value,
                        },
                      }))
                    }
                    placeholder="Feature name..."
                    className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-xs font-semibold text-ink"
                  />
                  <textarea
                    rows={2}
                    value={character.customBackground?.featureDescription ?? ''}
                    onChange={(e) =>
                      onUpdate((prev) => ({
                        ...prev,
                        customBackground: {
                          ...(prev.customBackground ?? { name: 'Custom Background', skillProficiencies: [], toolProficiencies: [], languages: [] }),
                          featureDescription: e.target.value,
                        },
                      }))
                    }
                    placeholder="Feature notes..."
                    className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-xs text-ink"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="border-b border-border-subtle pb-1">
            <select
              aria-label="Alignment"
              value={character.alignment}
              onChange={(e) => onUpdate((prev) => ({ ...prev, alignment: e.target.value }))}
              className="w-full bg-transparent text-sm font-bold text-ink focus:outline-none"
            >
              {!ALIGNMENT_OPTIONS.includes(character.alignment as (typeof ALIGNMENT_OPTIONS)[number]) && (
                <option value={character.alignment}>{character.alignment}</option>
              )}
              {ALIGNMENT_OPTIONS.map((a) => (
                <option key={a} value={a}>{a}</option>
              ))}
            </select>
            <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
              ALIGNMENT
            </div>
          </div>

          <div className="border-b border-border-subtle pb-1">
            <div className="flex items-center gap-1.5">
              {factionCrest && (
                <CrestImage relPath={factionCrest} fallbackKey="neutral" alt={character.faction} className="h-4 w-4 shrink-0 object-contain" />
              )}
              <select
                aria-label="Character Faction"
                value={character.faction}
                onChange={(e) =>
                  onUpdate((prev) => ({
                    ...prev,
                    faction: e.target.value as CharacterState['faction'],
                  }))
                }
                className="w-full min-w-0 bg-transparent text-sm font-bold capitalize text-ink focus:outline-none"
              >
                <option value="alliance">Alliance</option>
                <option value="horde">Horde</option>
                <option value="neutral">Neutral</option>
              </select>
            </div>
            <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
              FACTION
            </div>
          </div>

          <div className="border-b border-border-subtle pb-1">
            <input
              type="text"
              aria-label="Player Name"
              value={character.playerName}
              onChange={(e) => onUpdate((prev) => ({ ...prev, playerName: e.target.value }))}
              className="wow-input w-full rounded bg-transparent px-1.5 py-0.5 text-sm font-bold text-ink focus:outline-none"
              placeholder="Player Name"
            />
            <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
              PLAYER NAME
            </div>
          </div>

          <div className="border-b border-border-subtle pb-1">
            <input
              type="number"
              aria-label="Experience Points"
              min={0}
              value={character.xp}
              onChange={(e) => onUpdate((prev) => ({ ...prev, xp: Math.max(0, Number(e.target.value) || 0) }))}
              className="wow-input w-full rounded bg-transparent px-1.5 py-0.5 text-sm font-bold text-ink focus:outline-none"
            />
            <div className="mt-0.5 text-xs font-bold uppercase tracking-wider text-ink-muted">
              EXPERIENCE POINTS
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
