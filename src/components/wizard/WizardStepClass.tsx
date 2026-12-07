import { AlertTriangle } from 'lucide-react';
import { CLASSES_DATA, getClassById } from '../../engine/index.js';
import { CrestImage } from '../../themes/FallbackEmblems.js';
import { getClassCrestRelPath, getSpecIconRelPath } from '../../themes/assetResolver.js';

export interface WizardClassState {
  classId: string;
  specializationId: string;
  selectedOptions: Record<string, string[]>;
  unrestrictedClassRace: boolean;
}

export function WizardStepClass({
  state,
  startingLevel,
  subraceId,
  specialHeritageId,
  extendedContentEnabled,
  onChange,
  onToggleExtended,
}: {
  state: WizardClassState;
  startingLevel: number;
  subraceId: string;
  specialHeritageId: string;
  extendedContentEnabled: boolean;
  onChange: (patch: Partial<WizardClassState>) => void;
  onToggleExtended: (enabled: boolean) => void;
}) {
  const visibleClasses = CLASSES_DATA.filter((c) => extendedContentEnabled || !c.extendedOnly);
  const selectedClass = getClassById(state.classId) ?? visibleClasses[0];
  const visibleSpecs = selectedClass.specializations.filter((s) => extendedContentEnabled || !s.extendedOnly);
  const selectedSpec = visibleSpecs.find((s) => s.id === state.specializationId) ?? visibleSpecs[0];

  const unmetPrereq =
    selectedClass.prerequisiteSubrace &&
    specialHeritageId !== selectedClass.prerequisiteSubrace &&
    subraceId !== selectedClass.prerequisiteSubrace;

  const isHunter = selectedClass.id === 'hunter';
  const hunterTactic = state.selectedOptions.hunting_tactics?.[0] ?? 'lone_wolf';

  const toggleExtraListOption = (listId: string, itemId: string) => {
    const prev = state.selectedOptions[listId] ?? [];
    const next = prev.includes(itemId) ? prev.filter((x) => x !== itemId) : [...prev, itemId];
    onChange({
      selectedOptions: {
        ...state.selectedOptions,
        [listId]: next,
      },
    });
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-ink-muted">
          Choose Class ({visibleClasses.length} Available)
        </span>
        <div className="flex items-center gap-3 text-xs">
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-ink">
            <input
              type="checkbox"
              checked={extendedContentEnabled}
              onChange={(e) => onToggleExtended(e.target.checked)}
              className="accent-accent"
            />
            <span>Show Evoker &amp; Extended Specs</span>
          </label>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-ink">
            <input
              type="checkbox"
              checked={state.unrestrictedClassRace}
              onChange={(e) => onChange({ unrestrictedClassRace: e.target.checked })}
              className="accent-accent"
            />
            <span>Allow Unrestricted Race/Class</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {visibleClasses.map((cls) => {
          const selected = cls.id === selectedClass.id;
          return (
            <button
              key={cls.id}
              type="button"
              onClick={() => {
                const specs = cls.specializations.filter((s) => extendedContentEnabled || !s.extendedOnly);
                onChange({
                  classId: cls.id,
                  specializationId: specs[0]?.id ?? '',
                  selectedOptions: cls.id === 'hunter' ? { hunting_tactics: ['lone_wolf'] } : {},
                });
              }}
              className={`flex items-center gap-2 rounded-lg border p-2 text-left transition ${
                selected
                  ? 'border-2 border-ornament bg-banner text-banner-ink ring-1 ring-class-vibrant shadow-xs'
                  : 'border-border-subtle bg-surface text-ink hover:border-ornament'
              }`}
            >
              <CrestImage
                relPath={getClassCrestRelPath(cls.id)}
                fallbackKey={cls.id === 'evoker' ? 'evoker' : 'default'}
                alt={cls.name}
                className="h-8 w-8 shrink-0 object-contain"
              />
              <div className="min-w-0">
                <div className={`truncate text-xs font-bold ${selected ? 'text-banner-ink' : 'text-ink'}`}>{cls.name}</div>
                <div className={`truncate text-[10px] ${selected ? 'text-banner-muted' : 'text-ink-muted'}`}>
                  d{cls.hitDie} · {cls.savingThrows.map((s) => s.toUpperCase()).join('/')}
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {unmetPrereq && (
        <div className="flex items-start gap-2 rounded-lg border border-warning bg-elevated px-3 py-2 text-xs text-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
          <div>
            <strong>CoA v1.0 Prerequisite Note:</strong> <strong>{selectedClass.name}</strong> normally requires the{' '}
            <strong className="capitalize">{selectedClass.prerequisiteSubrace}</strong> Special Heritage in Step 1.{' '}
            {state.unrestrictedClassRace
              ? 'Unrestricted Race/Class is enabled — allowed!'
              : 'Enable "Allow Unrestricted Race/Class" above or choose that heritage in Step 1.'}
          </div>
        </div>
      )}

      {/* Class Overview + Specialization */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <div className="sheet-card rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-sheet-serif text-sm font-bold uppercase text-ink">
              {selectedClass.name} Chassis
            </h4>
            <span className="rounded bg-inset px-2 py-0.5 text-[10px] font-bold text-ink">
              Hit Die d{selectedClass.hitDie} · Subclass Lv.{selectedClass.subclassLevel}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px] text-ink-secondary">
            <div><strong>Armor:</strong> {selectedClass.armorProficiencies.join(', ') || 'None'}</div>
            <div><strong>Weapons:</strong> {selectedClass.weaponProficiencies.join(', ') || 'None'}</div>
            <div><strong>Spellcasting:</strong> {selectedClass.spellcasting.type === 'none' ? 'Martial / Non-caster' : `${selectedClass.spellcasting.type} (${selectedClass.spellcasting.ability.toUpperCase()})`}</div>
            <div><strong>Resource Pools:</strong> {selectedClass.resourcePools.map((p) => p.name).join(', ') || 'None'}</div>
          </div>

          {isHunter && (
            <div className="border-t border-border-subtle pt-2">
              <div className="mb-1 text-[11px] font-bold uppercase text-ink-muted">
                Lv.1 Hunting Tactics
              </div>
              <div className="flex gap-2">
                {[
                  { id: 'lone_wolf', label: 'Lone Wolf (+Focus Dice @ Lv6/14)' },
                  { id: 'animal_companion', label: 'Animal Companion' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      onChange({
                        selectedOptions: { ...state.selectedOptions, hunting_tactics: [opt.id] },
                      })
                    }
                    className={`rounded border px-2 py-1 text-xs font-semibold ${
                      hunterTactic === opt.id
                        ? 'border-class-vibrant bg-banner font-bold text-banner-ink'
                        : 'border-border-subtle bg-canvas text-ink hover:border-ornament'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="sheet-card rounded-lg p-3 space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-sheet-serif text-sm font-bold uppercase text-ink">
              Specialization {startingLevel < selectedClass.subclassLevel ? `(Unlocks Lv.${selectedClass.subclassLevel})` : '(Active)'}
            </h4>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {visibleSpecs.map((spec) => {
              const active = selectedSpec?.id === spec.id;
              const icon = getSpecIconRelPath(spec.id, selectedClass.id);
              return (
                <button
                  key={spec.id}
                  type="button"
                  onClick={() => onChange({ specializationId: spec.id })}
                  className={`flex items-center gap-2 rounded border p-2 text-left text-xs transition ${
                    active
                      ? 'border-2 border-class-vibrant bg-banner font-bold text-banner-ink'
                      : 'border-border-subtle bg-canvas text-ink-secondary hover:border-ornament hover:text-ink'
                  }`}
                >
                  <CrestImage
                    relPath={icon}
                    fallbackKey={selectedClass.id === 'evoker' ? 'evoker' : 'default'}
                    alt={spec.name}
                    className="h-6 w-6 shrink-0 rounded object-contain"
                  />
                  <div className="min-w-0">
                    <div className="truncate">{spec.name}</div>
                    {spec.extendedOnly && (
                      <div className={`text-[10px] ${active ? 'text-banner-muted' : 'text-ink-muted'}`}>
                        Extended Spec
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          {selectedSpec?.shortSummary && (
            <p className="text-[11px] text-ink-secondary">{selectedSpec.shortSummary}</p>
          )}
        </div>
      </div>

      {/* Extra Class Lists (optional picks at Lv 1 or starting level) */}
      {selectedClass.extraLists && selectedClass.extraLists.length > 0 && (
        <div className="sheet-card rounded-lg p-3 space-y-2">
          {selectedClass.extraLists.map((list) => {
            const picked = state.selectedOptions[list.id] ?? [];
            return (
              <div key={list.id}>
                <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase text-ink-muted">
                  <span>Optional {list.name} ({picked.length} selected)</span>
                </div>
                <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto">
                  {list.items.slice(0, 18).map((item) => {
                    const active = picked.includes(item.id);
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => toggleExtraListOption(list.id, item.id)}
                        title={item.description}
                        className={`rounded border px-2 py-0.5 text-xs font-medium transition ${
                          active
                            ? 'border-class-vibrant bg-banner font-bold text-banner-ink'
                            : 'border-border-subtle bg-canvas text-ink hover:border-ornament'
                        }`}
                      >
                        {item.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
