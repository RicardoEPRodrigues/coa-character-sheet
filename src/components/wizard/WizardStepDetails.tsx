import { useState, type ReactNode } from 'react';
import { Lock, Plus, Search, X } from 'lucide-react';
import { RadioDot } from './WizardStepper.js';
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

  const kitNames = buildStarterKitForClass(classId).map((e) => {
    const name = ITEMS_DATA.find((i) => i.id === e.itemId)?.name ?? e.itemId;
    return e.quantity > 1 ? `${name} ×${e.quantity}` : name;
  });
  const bgTools = isCustomBg ? state.customBackground.toolProficiencies : bg?.toolProficiencies ?? [];
  const bgLanguages = isCustomBg ? state.customBackground.languages : [];
  const classPickable = cls.skillChoices.from.filter((sk) => !bgSkills.has(sk));

  return (
    <div className="space-y-6">
      {/* Background */}
      <section className="space-y-3">
        <h3 className="sheet-section-title">Background</h3>
        <div className="flex flex-wrap items-start gap-4">
          <select
            value={isCustomBg ? 'custom' : bg?.id ?? ''}
            onChange={(e) => handleBackgroundChange(e.target.value)}
            aria-label="Background"
            className="wow-input h-10 w-[280px] border-accent text-sm font-semibold"
          >
            {BACKGROUNDS_DATA.filter((b) => extendedContentEnabled || !b.extendedOnly).map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            <option value="custom">Custom background (pick any 2 skills)</option>
          </select>
          {!isCustomBg && bg && (
            <p className="min-w-[240px] flex-1 text-[13px] leading-relaxed text-text-muted">
              {bg.description}
              {bg.featureName && (
                <span className="mt-1 block">
                  <span className="font-semibold text-text">{bg.featureName}.</span> {bg.featureDescription}
                </span>
              )}
            </p>
          )}
        </div>

        {isCustomBg && (
          <div className="space-y-4 rounded-md border border-border bg-surface p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="tile-label block">Background name</span>
                <input
                  type="text"
                  value={state.customBackground.name}
                  onChange={(e) => onChange({ customBackground: { ...state.customBackground, name: e.target.value } })}
                  placeholder="e.g. Magister of Dalaran"
                  className="wow-input h-9"
                />
              </label>
              <label className="space-y-1">
                <span className="tile-label block">Feature name</span>
                <input
                  type="text"
                  value={state.customBackground.featureName ?? ''}
                  onChange={(e) =>
                    onChange({ customBackground: { ...state.customBackground, featureName: e.target.value } })
                  }
                  placeholder="e.g. Kirin Tor Scholar"
                  className="wow-input h-9"
                />
              </label>
            </div>
            <textarea
              rows={2}
              value={state.customBackground.featureDescription ?? ''}
              onChange={(e) =>
                onChange({ customBackground: { ...state.customBackground, featureDescription: e.target.value } })
              }
              placeholder="Background feature or roleplay benefit notes..."
              aria-label="Feature description"
              className="wow-input text-[13px]"
            />
            <div className="space-y-2">
              <span className="tile-label block">
                Background skills · {state.customBackground.skillProficiencies.length} / 2
              </span>
              <div className="flex flex-wrap gap-2">
                {SKILLS.map((sk) => (
                  <Chip
                    key={sk}
                    variant={state.customBackground.skillProficiencies.includes(sk) ? 'picked' : 'idle'}
                    onClick={() => toggleCustomBgSkill(sk)}
                  >
                    {SKILL_LABELS[sk]}
                  </Chip>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <DraftAdder
                label="Tools & kits"
                value={customToolDraft}
                onValue={setCustomToolDraft}
                onAdd={addCustomTool}
                placeholder="e.g. Alchemist's supplies"
              />
              <DraftAdder
                label="Background languages"
                value={customLangDraft}
                onValue={setCustomLangDraft}
                onAdd={addCustomLanguage}
                placeholder="e.g. Thalassian"
              />
            </div>
          </div>
        )}
      </section>

      {/* Skills */}
      <section className="space-y-3">
        <h3 className="sheet-section-title">Skills</h3>
        <div className="grid grid-cols-[150px_1fr] items-center gap-x-4 gap-y-3 text-[13px]">
          <span className="text-text-muted">From background</span>
          <div className="flex flex-wrap gap-2">
            {bgSkills.size === 0 ? (
              <span className="text-text-muted">None yet</span>
            ) : (
              [...bgSkills].map((sk) => (
                <Chip key={sk} variant="locked">
                  {SKILL_LABELS[sk]}
                </Chip>
              ))
            )}
          </div>
          <span className="text-text-muted">
            {cls.name} · pick {cls.skillChoices.count}
            <span className="ml-1 text-[11px]">
              ({state.chosenClassSkills.length}/{cls.skillChoices.count})
            </span>
          </span>
          <div className="flex flex-wrap gap-2">
            {classPickable.map((sk) => {
              const picked = state.chosenClassSkills.includes(sk);
              const full = !picked && state.chosenClassSkills.length >= cls.skillChoices.count;
              return (
                <Chip
                  key={sk}
                  variant={picked ? 'picked' : 'idle'}
                  onClick={() => toggleClassSkill(sk)}
                  disabled={full}
                  title={`${SKILL_LABELS[sk]} (${SKILL_ABILITY_MAP[sk].toUpperCase()})`}
                >
                  {SKILL_LABELS[sk]}
                </Chip>
              );
            })}
          </div>
        </div>
      </section>

      {/* Tools & Languages */}
      <section className="space-y-3">
        <h3 className="sheet-section-title">Tools &amp; languages</h3>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-2">
            <span className="block text-[13px] text-text-muted">Tools</span>
            <div className="flex flex-wrap gap-2">
              {bgTools.length === 0 ? (
                <span className="text-[13px] text-text-muted">None</span>
              ) : (
                bgTools.map((tool) =>
                  isCustomBg ? (
                    <Chip
                      key={tool}
                      variant="picked"
                      onRemove={() =>
                        onChange({
                          customBackground: {
                            ...state.customBackground,
                            toolProficiencies: state.customBackground.toolProficiencies.filter((t) => t !== tool),
                          },
                        })
                      }
                    >
                      {tool}
                    </Chip>
                  ) : (
                    <Chip key={tool} variant="locked">
                      {tool}
                    </Chip>
                  )
                )
              )}
            </div>
          </div>
          <div className="space-y-2">
            <span className="block text-[13px] text-text-muted">
              Languages
              {bg?.languageChoices ? ` · background grants ${bg.languageChoices}` : ''}
              {state.extraLanguages.length > 0 ? ` · ${state.extraLanguages.length} extra` : ''}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {bgLanguages.map((lang) =>
                isCustomBg ? (
                  <Chip
                    key={lang}
                    variant="picked"
                    onRemove={() =>
                      onChange({
                        customBackground: {
                          ...state.customBackground,
                          languages: state.customBackground.languages.filter((l) => l !== lang),
                        },
                      })
                    }
                  >
                    {lang}
                  </Chip>
                ) : (
                  <Chip key={lang} variant="locked">
                    {lang}
                  </Chip>
                )
              )}
              {state.extraLanguages.map((l) => (
                <Chip
                  key={l}
                  variant="picked"
                  onRemove={() => onChange({ extraLanguages: state.extraLanguages.filter((x) => x !== l) })}
                >
                  {l}
                </Chip>
              ))}
              <label className="relative inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-dashed border-accent px-3 text-xs font-medium text-accent-text">
                <Plus className="h-3 w-3" /> Add
                <select
                  value=""
                  aria-label="Add language"
                  onChange={(e) => {
                    const v = e.target.value;
                    if (v && !state.extraLanguages.includes(v)) {
                      onChange({ extraLanguages: [...state.extraLanguages, v] });
                    }
                  }}
                  className="absolute inset-0 cursor-pointer opacity-0"
                >
                  <option value="">Add language…</option>
                  {LANGUAGES_DATA.filter((l) => !state.extraLanguages.includes(l.name)).map((l) => (
                    <option key={l.id} value={l.name}>
                      {l.name} ({l.category})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>
        </div>
      </section>

      {/* Equipment */}
      <section className="space-y-3">
        <h3 className="sheet-section-title">Starting equipment</h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <button
            type="button"
            role="radio"
            aria-checked={state.equipmentMode === 'starter_kit'}
            onClick={() =>
              onChange({ equipmentMode: 'starter_kit', inventory: buildStarterKitForClass(classId), startingGp: 15 })
            }
            className={`flex items-start gap-3 rounded-md border px-4 py-3.5 text-left transition ${
              state.equipmentMode === 'starter_kit' ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
            }`}
          >
            <RadioDot on={state.equipmentMode === 'starter_kit'} />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-text">Class starter kit</span>
              <span className="block text-xs leading-relaxed text-text-muted">{kitNames.join(' · ')} · 15 GP</span>
            </span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={state.equipmentMode === 'starting_wealth'}
            onClick={() =>
              onChange({ equipmentMode: 'starting_wealth', inventory: [], startingGp: cls.startingWealthAverageGp })
            }
            className={`flex items-start gap-3 rounded-md border px-4 py-3.5 text-left transition ${
              state.equipmentMode === 'starting_wealth'
                ? 'border-accent bg-surface-2'
                : 'border-border bg-surface hover:border-border-strong'
            }`}
          >
            <RadioDot on={state.equipmentMode === 'starting_wealth'} />
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-semibold text-text">Starting wealth</span>
              <span className="block text-xs leading-relaxed text-text-muted">
                Take {cls.startingWealthAverageGp} GP instead and buy your own gear from the Compendium
              </span>
            </span>
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {state.inventory.map((entry) => {
            const item = ITEMS_DATA.find((i) => i.id === entry.itemId);
            return (
              <Chip
                key={entry.instanceId}
                variant="locked"
                noLock
                onRemove={() => onChange({ inventory: state.inventory.filter((x) => x.instanceId !== entry.instanceId) })}
              >
                {item?.name ?? entry.itemId}
                {entry.quantity > 1 ? ` ×${entry.quantity}` : ''}
              </Chip>
            );
          })}
          <span className="flex items-center gap-1.5">
            <select
              value={itemToAdd}
              onChange={(e) => setItemToAdd(e.target.value)}
              aria-label="Item to add"
              className="wow-input h-7 w-52 py-0 text-xs"
            >
              {ITEMS_DATA.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({i.category}
                  {i.costGp ? ` · ${i.costGp} gp` : ''})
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
              className="inline-flex h-7 items-center gap-1 rounded-full border border-dashed border-accent px-3 text-xs font-medium text-accent-text"
            >
              <Plus className="h-3 w-3" /> Add item
            </button>
          </span>
        </div>

        <label className="flex items-center gap-3 text-[13px] text-text-muted">
          Starting coinage
          <span className="flex h-8 items-center gap-1.5 rounded-md border border-border-strong bg-surface px-2.5">
            <input
              type="number"
              min={0}
              value={state.startingGp}
              aria-label="Starting gold"
              onChange={(e) => onChange({ startingGp: Math.max(0, Number(e.target.value) || 0) })}
              className="bare-input w-14 font-semibold"
            />
            <span className="text-[11px] text-text-muted">GP</span>
          </span>
        </label>
      </section>

      {/* Starting Spells (if caster) */}
      {hasCasting && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="sheet-section-title">Starting spells · {state.knownSpellIds.length} selected</h3>
            <label className="flex h-8 w-56 items-center gap-2 rounded-md border border-border-strong bg-surface px-2.5 focus-within:border-accent">
              <Search className="h-3.5 w-3.5 text-text-muted" />
              <input
                type="text"
                value={spellFilter}
                onChange={(e) => setSpellFilter(e.target.value)}
                placeholder="Filter spells..."
                className="input-plain flex-1 text-xs placeholder:text-text-muted"
              />
            </label>
          </div>
          <div className="grid max-h-[240px] grid-cols-2 gap-2 overflow-y-auto pr-1 lg:grid-cols-3">
            {filteredSpells.map((sp) => {
              const picked = state.knownSpellIds.includes(sp.id);
              return (
                <button
                  key={sp.id}
                  type="button"
                  aria-pressed={picked}
                  onClick={() =>
                    onChange({
                      knownSpellIds: picked
                        ? state.knownSpellIds.filter((id) => id !== sp.id)
                        : [...state.knownSpellIds, sp.id],
                    })
                  }
                  className={`flex items-center gap-2 rounded-md border px-3 py-2 text-left text-[13px] text-text transition ${
                    picked ? 'border-accent bg-surface-2' : 'border-border bg-surface hover:border-border-strong'
                  }`}
                >
                  <span className="w-7 shrink-0 rounded bg-surface-2 py-px text-center text-[10px] font-bold text-text-muted">
                    {sp.level === 0 ? 'C' : sp.level}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{sp.name}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}

function Chip({
  variant,
  children,
  onClick,
  onRemove,
  disabled,
  title,
  noLock,
}: {
  variant: 'locked' | 'picked' | 'idle';
  children: ReactNode;
  onClick?: () => void;
  onRemove?: () => void;
  disabled?: boolean;
  title?: string;
  noLock?: boolean;
}) {
  const tone =
    variant === 'picked'
      ? 'border-accent bg-accent-soft text-accent-text'
      : variant === 'locked'
        ? 'border-border-strong bg-surface-2 text-text'
        : 'border-border-strong text-text-muted hover:border-accent hover:text-text';
  const body = (
    <>
      {variant === 'locked' && !noLock && <Lock className="h-3 w-3 text-text-muted" />}
      {children}
    </>
  );
  return (
    <span className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium ${tone}`}>
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-pressed={variant === 'picked'}
          title={title}
          className="inline-flex items-center gap-1.5 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {body}
        </button>
      ) : (
        body
      )}
      {onRemove && (
        <button type="button" onClick={onRemove} aria-label="Remove" className="-mr-1 text-text-muted hover:text-danger">
          <X className="h-3 w-3" />
        </button>
      )}
    </span>
  );
}

function DraftAdder({
  label,
  value,
  onValue,
  onAdd,
  placeholder,
}: {
  label: string;
  value: string;
  onValue: (v: string) => void;
  onAdd: () => void;
  placeholder: string;
}) {
  return (
    <div className="space-y-1">
      <span className="tile-label block">{label}</span>
      <div className="flex gap-2">
        <input
          type="text"
          value={value}
          onChange={(e) => onValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              onAdd();
            }
          }}
          placeholder={placeholder}
          aria-label={label}
          className="wow-input h-9 min-w-0 flex-1"
        />
        <button type="button" onClick={onAdd} aria-label={`Add ${label.toLowerCase()}`} className="topbar-btn h-9">
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
