import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import {
  SKILLS,
  SKILL_ABILITY_MAP,
  SKILL_LABELS,
  type CustomBackgroundData,
  type InventoryItemEntry,
  type SkillKey,
} from '../../types/index.js';
import {
  BACKGROUNDS_DATA,
  getBackgroundById,
  getClassById,
  ITEMS_DATA,
  LANGUAGES_DATA,
  SPELLS_DATA,
} from '../../engine/index.js';

export interface WizardDetailsState {
  backgroundId: string;
  customBackground: CustomBackgroundData;
  chosenClassSkills: SkillKey[];
  extraLanguages: string[];
  professions: { id: string; name: string; skill: number; maxSkill: number }[];
  equipmentMode: 'starter_kit' | 'starting_wealth';
  inventory: InventoryItemEntry[];
  startingGp: number;
  knownSpellIds: string[];
}

export function buildStarterKitForClass(classId: string): InventoryItemEntry[] {
  const mk = (idx: number, itemId: string, equipped = true, quantity = 1): InventoryItemEntry => ({
    instanceId: `init-${idx}-${itemId}`,
    itemId,
    quantity,
    equipped,
  });

  switch (classId) {
    case 'warrior':
      return [mk(1, 'chain_mail'), mk(2, 'greataxe'), mk(3, 'handaxe', true, 2)];
    case 'paladin':
      return [mk(1, 'chain_mail'), mk(2, 'longsword'), mk(3, 'shield'), mk(4, 'libram', false)];
    case 'death_knight':
      return [mk(1, 'chain_mail'), mk(2, 'greatsword'), mk(3, 'javelin', false, 2)];
    case 'hunter':
      return [mk(1, 'studded_leather_armor'), mk(2, 'longbow'), mk(3, 'shortsword')];
    case 'rogue':
      return [mk(1, 'leather_armor'), mk(2, 'rapier'), mk(3, 'dagger', true, 2)];
    case 'demon_hunter':
      return [mk(1, 'warglaive', true, 2), mk(2, 'dagger')];
    case 'druid':
      return [mk(1, 'leather_armor'), mk(2, 'quarterstaff'), mk(3, 'warclaw')];
    case 'shaman':
      return [mk(1, 'scale_mail'), mk(2, 'mace'), mk(3, 'shield'), mk(4, 'shamanic_totem', false)];
    case 'monk':
      return [mk(1, 'shortsword'), mk(2, 'hand_blade')];
    case 'mage':
    case 'priest':
    case 'warlock':
      return [mk(1, 'quarterstaff'), mk(2, 'dagger')];
    case 'evoker':
      return [mk(1, 'scale_mail'), mk(2, 'dagger')];
    default:
      return [mk(1, 'leather_armor'), mk(2, 'shortsword')];
  }
}

export function WizardStepDetails({
  classId,
  extendedContentEnabled,
  state,
  onChange,
}: {
  classId: string;
  extendedContentEnabled: boolean;
  state: WizardDetailsState;
  onChange: (patch: Partial<WizardDetailsState>) => void;
}) {
  const [itemToAdd, setItemToAdd] = useState(ITEMS_DATA[0]?.id ?? 'longsword');
  const [langToAdd, setLangToAdd] = useState(LANGUAGES_DATA[0]?.name ?? 'Common');
  const [customToolDraft, setCustomToolDraft] = useState('');
  const [customLangDraft, setCustomLangDraft] = useState('');
  const [spellFilter, setSpellFilter] = useState('');

  const cls = getClassById(classId)!;
  const isCustomBg = state.backgroundId === 'custom';
  const bg = isCustomBg ? undefined : getBackgroundById(state.backgroundId);
  const bgSkills = new Set<SkillKey>(
    isCustomBg ? state.customBackground.skillProficiencies : bg?.skillProficiencies ?? []
  );

  const handleBackgroundChange = (nextBgId: string) => {
    const nextBgSkills =
      nextBgId === 'custom'
        ? new Set(state.customBackground.skillProficiencies)
        : new Set(getBackgroundById(nextBgId)?.skillProficiencies ?? []);
    onChange({
      backgroundId: nextBgId,
      chosenClassSkills: state.chosenClassSkills.filter((sk) => !nextBgSkills.has(sk)),
    });
  };

  const toggleCustomBgSkill = (sk: SkillKey) => {
    const current = state.customBackground.skillProficiencies;
    if (current.includes(sk)) {
      onChange({
        customBackground: {
          ...state.customBackground,
          skillProficiencies: current.filter((s) => s !== sk),
        },
      });
    } else if (current.length < 2) {
      const nextSkills = [...current, sk];
      onChange({
        customBackground: {
          ...state.customBackground,
          skillProficiencies: nextSkills,
        },
        chosenClassSkills: state.chosenClassSkills.filter((s) => s !== sk),
      });
    }
  };

  const addCustomTool = () => {
    const val = customToolDraft.trim();
    if (!val || state.customBackground.toolProficiencies.includes(val)) return;
    onChange({
      customBackground: {
        ...state.customBackground,
        toolProficiencies: [...state.customBackground.toolProficiencies, val],
      },
    });
    setCustomToolDraft('');
  };

  const addCustomLanguage = () => {
    const val = customLangDraft.trim();
    if (!val || state.customBackground.languages.includes(val)) return;
    onChange({
      customBackground: {
        ...state.customBackground,
        languages: [...state.customBackground.languages, val],
      },
    });
    setCustomLangDraft('');
  };

  const toggleClassSkill = (sk: SkillKey) => {
    if (bgSkills.has(sk)) return;
    const exists = state.chosenClassSkills.includes(sk);
    if (exists) {
      onChange({ chosenClassSkills: state.chosenClassSkills.filter((s) => s !== sk) });
    } else if (state.chosenClassSkills.length < cls.skillChoices.count) {
      onChange({ chosenClassSkills: [...state.chosenClassSkills, sk] });
    }
  };

  const hasCasting = cls.spellcasting.type !== 'none';
  const classSpells = hasCasting
    ? SPELLS_DATA.filter(
        (sp) =>
          sp.level <= 1 &&
          (extendedContentEnabled || !sp.extendedOnly) &&
          (sp.classes.includes(cls.id) || (cls.id === 'evoker' && sp.classes.includes('mage')))
      )
    : [];

  const filteredSpells = classSpells.filter((sp) =>
    !spellFilter.trim() ? true : sp.name.toLowerCase().includes(spellFilter.toLowerCase())
  );

  return (
    <div className="space-y-4">
      {/* Background + Class Skills */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="sheet-card rounded-lg p-3 space-y-2">
          <label className="block text-[11px] font-bold uppercase text-ink-muted">
            Background
          </label>
          <select
            value={isCustomBg ? 'custom' : bg?.id ?? ''}
            onChange={(e) => handleBackgroundChange(e.target.value)}
            className="w-full rounded border border-border-subtle bg-canvas px-2.5 py-1.5 text-sm font-semibold text-ink"
          >
            {BACKGROUNDS_DATA.filter((b) => extendedContentEnabled || !b.extendedOnly).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name} ({b.skillProficiencies.map((s) => SKILL_LABELS[s]).join(', ')})
              </option>
            ))}
            <option value="custom">Custom Background (5e Rules — Pick Any 2 Skills)</option>
          </select>

          {isCustomBg ? (
            <div className="space-y-2.5 rounded border border-ornament/70 bg-elevated/60 p-2.5 text-xs">
              <div>
                <label className="mb-1 block text-[11px] font-bold uppercase text-ink-muted">
                  Custom Background Name
                </label>
                <input
                  type="text"
                  value={state.customBackground.name}
                  onChange={(e) =>
                    onChange({ customBackground: { ...state.customBackground, name: e.target.value } })
                  }
                  placeholder="e.g. Magister of Dalaran"
                  className="w-full rounded border border-border-subtle bg-canvas px-2.5 py-1.5 text-sm text-ink"
                />
              </div>

              <div>
                <div className="mb-1 text-[11px] font-bold uppercase text-ink-muted">
                  Background Skills ({state.customBackground.skillProficiencies.length} / 2)
                </div>
                <div className="flex flex-wrap gap-1">
                  {SKILLS.map((sk) => {
                    const active = state.customBackground.skillProficiencies.includes(sk);
                    return (
                      <button
                        key={sk}
                        type="button"
                        onClick={() => toggleCustomBgSkill(sk)}
                        className={`rounded border px-2 py-0.5 text-xs font-medium transition ${
                          active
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

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-ink-muted">
                    Tools &amp; Kits
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={customToolDraft}
                      onChange={(e) => setCustomToolDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomTool();
                        }
                      }}
                      placeholder="e.g. Alchemist's supplies"
                      className="min-w-0 flex-1 rounded border border-border-subtle bg-canvas px-2 py-1 text-xs text-ink"
                    />
                    <button
                      type="button"
                      onClick={addCustomTool}
                      className="wow-btn-secondary text-xs font-bold"
                    >
                      +
                    </button>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {state.customBackground.toolProficiencies.map((tool) => (
                      <span key={tool} className="inline-flex items-center gap-1 rounded border border-border-subtle bg-canvas px-1.5 py-0.5 text-[11px] text-ink">
                        {tool}
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              customBackground: {
                                ...state.customBackground,
                                toolProficiencies: state.customBackground.toolProficiencies.filter((t) => t !== tool),
                              },
                            })
                          }
                          className="text-danger hover:opacity-80"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-bold uppercase text-ink-muted">
                    Background Languages
                  </label>
                  <div className="flex gap-1">
                    <input
                      type="text"
                      value={customLangDraft}
                      onChange={(e) => setCustomLangDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          addCustomLanguage();
                        }
                      }}
                      placeholder="e.g. Thalassian"
                      className="min-w-0 flex-1 rounded border border-border-subtle bg-canvas px-2 py-1 text-xs text-ink"
                    />
                    <button
                      type="button"
                      onClick={addCustomLanguage}
                      className="wow-btn-secondary text-xs font-bold"
                    >
                      +
                    </button>
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {state.customBackground.languages.map((lang) => (
                      <span key={lang} className="inline-flex items-center gap-1 rounded border border-border-subtle bg-canvas px-1.5 py-0.5 text-[11px] text-ink">
                        {lang}
                        <button
                          type="button"
                          onClick={() =>
                            onChange({
                              customBackground: {
                                ...state.customBackground,
                                languages: state.customBackground.languages.filter((l) => l !== lang),
                              },
                            })
                          }
                          className="text-danger hover:opacity-80"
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
                  value={state.customBackground.featureName ?? ''}
                  onChange={(e) =>
                    onChange({ customBackground: { ...state.customBackground, featureName: e.target.value } })
                  }
                  placeholder="Feature Name (e.g. Kirin Tor Scholar)"
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-xs font-semibold text-ink"
                />
                <textarea
                  rows={2}
                  value={state.customBackground.featureDescription ?? ''}
                  onChange={(e) =>
                    onChange({ customBackground: { ...state.customBackground, featureDescription: e.target.value } })
                  }
                  placeholder="Background feature or roleplay benefit notes..."
                  className="w-full rounded border border-border-subtle bg-canvas px-2 py-1 text-xs text-ink"
                />
              </div>
            </div>
          ) : (
            bg && (
              <div className="space-y-1 text-xs text-ink-secondary">
                <div><strong>Auto Skills:</strong> {bg.skillProficiencies.map((s) => SKILL_LABELS[s]).join(', ') || 'None'}</div>
                <div><strong>Tools:</strong> {bg.toolProficiencies.join(', ') || 'None'}</div>
                {bg.featureName && (
                  <div><strong>Feature ({bg.featureName}):</strong> {bg.featureDescription}</div>
                )}
              </div>
            )
          )}
        </div>

        <div className="sheet-card rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold uppercase text-ink-muted">
            <span>Class Skill Proficiencies ({state.chosenClassSkills.length} / {cls.skillChoices.count})</span>
            <span className="text-[10px] font-normal">Locked = Background</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {cls.skillChoices.from.map((sk) => {
              const fromBg = bgSkills.has(sk);
              const picked = state.chosenClassSkills.includes(sk);
              return (
                <button
                  key={sk}
                  type="button"
                  disabled={fromBg}
                  onClick={() => toggleClassSkill(sk)}
                  className={`rounded border px-2 py-0.5 text-xs font-medium transition ${
                    fromBg
                      ? 'border-ornament bg-elevated font-bold text-ink opacity-90'
                      : picked
                        ? 'border-class-vibrant bg-banner font-bold text-banner-ink'
                        : 'border-border-subtle bg-canvas text-ink hover:border-ornament'
                  }`}
                >
                  {SKILL_LABELS[sk]} ({SKILL_ABILITY_MAP[sk].toUpperCase()}){fromBg ? ' ★' : ''}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Extra Languages */}
      <div className="sheet-card rounded-lg p-3 space-y-2">
        <div className="text-[11px] font-bold uppercase text-ink-muted">Extra Languages</div>
        <div className="flex gap-1.5">
          <select
            value={langToAdd}
            onChange={(e) => setLangToAdd(e.target.value)}
            className="flex-1 rounded border border-border-subtle bg-canvas px-2 py-1 text-xs text-ink"
          >
            {LANGUAGES_DATA.map((l) => (
              <option key={l.id} value={l.name}>{l.name} ({l.category})</option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              if (!state.extraLanguages.includes(langToAdd)) {
                onChange({ extraLanguages: [...state.extraLanguages, langToAdd] });
              }
            }}
            className="wow-btn-secondary inline-flex items-center gap-1 text-xs font-bold"
          >
            <Plus className="h-3 w-3" /> Add
          </button>
        </div>
        <div className="flex flex-wrap gap-1">
          {state.extraLanguages.map((l) => (
            <span key={l} className="inline-flex items-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-0.5 text-[11px] font-medium text-ink">
              {l}
              <button
                type="button"
                onClick={() => onChange({ extraLanguages: state.extraLanguages.filter((x) => x !== l) })}
                className="text-danger hover:opacity-80"
              >
                ×
              </button>
            </span>
          ))}
        </div>
      </div>

      {/* Equipment */}
      <div className="sheet-card rounded-lg p-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase text-ink-muted">Starting Equipment &amp; Coinage</span>
          <div className="flex items-center gap-1.5 text-xs">
            <button
              type="button"
              onClick={() =>
                onChange({
                  equipmentMode: 'starter_kit',
                  inventory: buildStarterKitForClass(classId),
                  startingGp: 15,
                })
              }
              className={
                state.equipmentMode === 'starter_kit'
                  ? 'wow-btn-primary text-xs font-bold'
                  : 'wow-btn-secondary text-xs font-semibold'
              }
            >
              Class Starter Kit
            </button>
            <button
              type="button"
              onClick={() =>
                onChange({
                  equipmentMode: 'starting_wealth',
                  inventory: [],
                  startingGp: cls.startingWealthAverageGp,
                })
              }
              className={
                state.equipmentMode === 'starting_wealth'
                  ? 'wow-btn-primary text-xs font-bold'
                  : 'wow-btn-secondary text-xs font-semibold'
              }
            >
              Starting Wealth ({cls.startingWealthAverageGp} gp)
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={itemToAdd}
            onChange={(e) => setItemToAdd(e.target.value)}
            className="flex-1 rounded border border-border-subtle bg-canvas px-2 py-1 text-xs text-ink"
          >
            {ITEMS_DATA.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.category}{i.costGp ? ` · ${i.costGp} gp` : ''})
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() =>
              onChange({
                inventory: [
                  ...state.inventory,
                  {
                    instanceId: `wiz-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    itemId: itemToAdd,
                    quantity: 1,
                    equipped: true,
                  },
                ],
              })
            }
            className="wow-btn-secondary inline-flex items-center gap-1 text-xs font-bold"
          >
            <Plus className="h-3 w-3" /> Add Item
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {state.inventory.map((entry) => {
            const item = ITEMS_DATA.find((i) => i.id === entry.itemId);
            return (
              <div key={entry.instanceId} className="inline-flex items-center gap-1.5 rounded border border-border-subtle bg-elevated px-2 py-1 text-xs text-ink">
                <span>{item?.name ?? entry.itemId}{entry.quantity > 1 ? ` ×${entry.quantity}` : ''}</span>
                <button
                  type="button"
                  onClick={() =>
                    onChange({ inventory: state.inventory.filter((x) => x.instanceId !== entry.instanceId) })
                  }
                  className="text-danger hover:opacity-80"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
          <span className="rounded border border-border-subtle bg-inset px-2 py-1 text-xs font-bold text-ink">
            {state.startingGp} gp
          </span>
        </div>
      </div>

      {/* Starting Spells (if caster) */}
      {hasCasting && (
        <div className="sheet-card rounded-lg p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase text-ink-muted">
              Starting Cantrips &amp; Level 1 Spells ({state.knownSpellIds.length} selected)
            </span>
            <input
              type="text"
              value={spellFilter}
              onChange={(e) => setSpellFilter(e.target.value)}
              placeholder="Filter spells..."
              className="w-44 rounded border border-border-subtle bg-canvas px-2 py-0.5 text-xs text-ink"
            />
          </div>
          <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
            {filteredSpells.map((sp) => {
              const picked = state.knownSpellIds.includes(sp.id);
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      knownSpellIds: picked
                        ? state.knownSpellIds.filter((id) => id !== sp.id)
                        : [...state.knownSpellIds, sp.id],
                    })
                  }
                  className={`rounded border px-2 py-0.5 text-xs font-medium transition ${
                    picked
                      ? 'border-class-vibrant bg-banner font-bold text-banner-ink'
                      : 'border-border-subtle bg-canvas text-ink hover:border-ornament'
                  }`}
                >
                  {sp.level === 0 ? '[C]' : '[1]'} {sp.name}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
