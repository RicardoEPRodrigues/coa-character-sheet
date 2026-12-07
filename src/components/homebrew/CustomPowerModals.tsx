import { useEffect, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import type {
  CustomConditionEntry,
  CustomFeatureEntry,
  CustomModifier,
  CustomResourcePoolEntry,
  CustomSpellEntry,
  DieSize,
} from '../../types/index.js';
import { ModifierListBuilder } from './ModifierListBuilder.js';

export function CustomSpellModal({
  open,
  onClose,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (spell: CustomSpellEntry, saveToHomebrew: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [level, setLevel] = useState(1);
  const [school, setSchool] = useState('Evocation');
  const [castingTime, setCastingTime] = useState('1 action');
  const [range, setRange] = useState('60 feet');
  const [components, setComponents] = useState('V, S');
  const [duration, setDuration] = useState('Instantaneous');
  const [concentration, setConcentration] = useState(false);
  const [ritual, setRitual] = useState(false);
  const [attackRoll, setAttackRoll] = useState(false);
  const [damageFormula, setDamageFormula] = useState('');
  const [damageType, setDamageType] = useState('Fire');
  const [resourceCostText, setResourceCostText] = useState('');
  const [description, setDescription] = useState('');
  const [higherLevels, setHigherLevels] = useState('');
  const [saveToHomebrew, setSaveToHomebrew] = useState(true);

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

  if (!open) return null;

  const handleSave = () => {
    if (!name.trim()) return;
    onSave(
      {
        id: `cspell_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        level,
        school,
        castingTime,
        range,
        components,
        duration,
        concentration,
        ritual,
        attackRoll,
        ...(damageFormula.trim() ? { damageFormula: damageFormula.trim(), damageType: damageType.trim() } : {}),
        ...(resourceCostText.trim() ? { resourceCostText: resourceCostText.trim() } : {}),
        description: description.trim() || 'Custom campaign spell.',
        ...(higherLevels.trim() ? { higherLevels: higherLevels.trim() } : {}),
      },
      saveToHomebrew
    );
    setName('');
    setDescription('');
    onClose();
  };

  return (
    <div data-hoa-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="sheet-paper modal-faction-frame flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-4 py-2.5 text-chrome-ink">
          <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
            Create Custom Spell
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-4 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Spell Name"
              className="rounded border border-border-strong bg-surface px-2.5 py-1.5 font-bold text-ink sm:col-span-2"
            />
            <select
              value={level}
              onChange={(e) => setLevel(Number(e.target.value))}
              className="rounded border border-border-strong bg-surface px-2 py-1.5 font-bold text-ink"
            >
              <option value={0}>Cantrip (Lv.0)</option>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((l) => (
                <option key={l} value={l}>Level {l}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <input type="text" value={school} onChange={(e) => setSchool(e.target.value)} placeholder="School" className="rounded border border-border-subtle bg-surface px-2 py-1" />
            <input type="text" value={castingTime} onChange={(e) => setCastingTime(e.target.value)} placeholder="Casting Time" className="rounded border border-border-subtle bg-surface px-2 py-1" />
            <input type="text" value={range} onChange={(e) => setRange(e.target.value)} placeholder="Range" className="rounded border border-border-subtle bg-surface px-2 py-1" />
            <input type="text" value={duration} onChange={(e) => setDuration(e.target.value)} placeholder="Duration" className="rounded border border-border-subtle bg-surface px-2 py-1" />
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <input type="text" value={components} onChange={(e) => setComponents(e.target.value)} placeholder="Components" className="rounded border border-border-subtle bg-surface px-2 py-1" />
            <input type="text" value={damageFormula} onChange={(e) => setDamageFormula(e.target.value)} placeholder="Roll (e.g. 3d8)" className="rounded border border-border-subtle bg-surface px-2 py-1" />
            <input type="text" value={damageType} onChange={(e) => setDamageType(e.target.value)} placeholder="Damage Type" className="rounded border border-border-subtle bg-surface px-2 py-1" />
            <input type="text" value={resourceCostText} onChange={(e) => setResourceCostText(e.target.value)} placeholder="Cost (e.g. 1 Focus)" className="rounded border border-border-subtle bg-surface px-2 py-1" />
          </div>

          <div className="flex flex-wrap gap-4">
            <label className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <input type="checkbox" checked={concentration} onChange={(e) => setConcentration(e.target.checked)} className="accent-accent" />
              Concentration
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <input type="checkbox" checked={ritual} onChange={(e) => setRitual(e.target.checked)} className="accent-accent" />
              Ritual
            </label>
            <label className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <input type="checkbox" checked={attackRoll} onChange={(e) => setAttackRoll(e.target.checked)} className="accent-accent" />
              Spell Attack Roll
            </label>
          </div>

          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Spell description & saving throw effects..."
            className="w-full rounded border border-border-subtle bg-surface p-2 text-xs"
          />
          <input
            type="text"
            value={higherLevels}
            onChange={(e) => setHigherLevels(e.target.value)}
            placeholder="At Higher Levels (optional)..."
            className="w-full rounded border border-border-subtle bg-surface px-2 py-1 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-elevated px-4 py-2.5 text-xs">
          <label className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <input type="checkbox" checked={saveToHomebrew} onChange={(e) => setSaveToHomebrew(e.target.checked)} className="accent-accent" />
            Save to Campaign Homebrew Library
          </label>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded bg-accent px-4 py-1.5 font-bold text-on-accent"
          >
            <Sparkles className="h-3.5 w-3.5" /> Add Spell
          </button>
        </div>
      </div>
    </div>
  );
}

export function CustomFeatureModal({
  open,
  onClose,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (feature: CustomFeatureEntry, saveToHomebrew: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [source, setSource] = useState('Blessing / Homebrew');
  const [actionType, setActionType] = useState<CustomFeatureEntry['actionType']>('passive');
  const [description, setDescription] = useState('');
  const [modifiers, setModifiers] = useState<CustomModifier[]>([]);
  const [saveToHomebrew, setSaveToHomebrew] = useState(true);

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

  if (!open) return null;

  const handleSave = () => {
    if (!name.trim()) return;
    onSave(
      {
        id: `cfeat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: name.trim(),
        source: source.trim() || 'Custom',
        actionType,
        active: true,
        description: description.trim() || 'Custom ability or blessing.',
        modifiers: modifiers.map((m) => ({ ...m, sourceLabel: m.sourceLabel || name.trim() })),
      },
      saveToHomebrew
    );
    setName('');
    setDescription('');
    setModifiers([]);
    onClose();
  };

  return (
    <div data-hoa-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="sheet-paper modal-faction-frame flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-4 py-2.5 text-chrome-ink">
          <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
            Create Custom Feature, Feat or Blessing
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Feature / Blessing Name" className="rounded border border-border-strong bg-surface px-2.5 py-1.5 font-bold text-ink" />
            <input type="text" value={source} onChange={(e) => setSource(e.target.value)} placeholder="Source (e.g. Naaru Blessing)" className="rounded border border-border-strong bg-surface px-2.5 py-1.5 text-ink" />
            <select
              value={actionType}
              onChange={(e) => setActionType(e.target.value as CustomFeatureEntry['actionType'])}
              className="rounded border border-border-strong bg-surface px-2 py-1.5 font-semibold text-ink"
            >
              <option value="passive">Passive</option>
              <option value="action">Action</option>
              <option value="bonus_action">Bonus Action</option>
              <option value="reaction">Reaction</option>
            </select>
          </div>

          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Rules text & narrative effect..."
            className="w-full rounded border border-border-subtle bg-surface p-2 text-xs"
          />

          <ModifierListBuilder
            modifiers={modifiers}
            defaultSourceLabel={name || 'Custom Feature'}
            showActiveWhen={false}
            onChange={setModifiers}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-elevated px-4 py-2.5 text-xs">
          <label className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <input type="checkbox" checked={saveToHomebrew} onChange={(e) => setSaveToHomebrew(e.target.checked)} className="accent-accent" />
            Save to Campaign Homebrew Library
          </label>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1 rounded bg-accent px-4 py-1.5 font-bold text-on-accent"
          >
            <Sparkles className="h-3.5 w-3.5" /> Add Feature
          </button>
        </div>
      </div>
    </div>
  );
}

export function CustomResourceModal({
  open,
  onClose,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (pool: CustomResourcePoolEntry) => void;
}) {
  const [name, setName] = useState('');
  const [max, setMax] = useState(3);
  const [dieSize, setDieSize] = useState<DieSize | ''>('');
  const [recharge, setRecharge] = useState<CustomResourcePoolEntry['recharge']>('short');
  const [description, setDescription] = useState('');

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

  if (!open) return null;

  return (
    <div data-hoa-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="sheet-paper modal-faction-frame w-full max-w-md overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-4 py-2.5 text-chrome-ink">
          <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
            Add Custom Resource Pool
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="space-y-2.5 p-4 text-xs">
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Pool Name (e.g. Combo Points, Astral Power)" className="w-full rounded border border-border-strong bg-surface px-2.5 py-1.5 font-bold text-ink" />
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Max</label>
              <input type="number" min={1} max={100} value={max} onChange={(e) => setMax(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded border border-border-subtle bg-surface px-2 py-1 font-bold text-ink" />
            </div>
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Die (Opt)</label>
              <select value={dieSize} onChange={(e) => setDieSize(e.target.value as DieSize | '')} className="w-full rounded border border-border-subtle bg-surface px-2 py-1 text-ink">
                <option value="">Pips/Uses</option>
                {(['d4', 'd6', 'd8', 'd10', 'd12'] as DieSize[]).map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-0.5 block text-[10px] font-bold uppercase text-ink-muted">Recharge</label>
              <select value={recharge} onChange={(e) => setRecharge(e.target.value as CustomResourcePoolEntry['recharge'])} className="w-full rounded border border-border-subtle bg-surface px-2 py-1 text-ink">
                <option value="short">Short Rest</option>
                <option value="long">Long Rest</option>
                <option value="manual">Manual</option>
              </select>
            </div>
          </div>
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Usage notes..." className="w-full rounded border border-border-subtle bg-surface p-2" />
        </div>
        <div className="flex justify-end gap-2 border-t border-border-subtle bg-elevated px-4 py-2.5 text-xs">
          <button type="button" onClick={onClose} className="rounded border border-border-strong bg-surface px-3 py-1 font-bold text-ink">Cancel</button>
          <button
            type="button"
            onClick={() => {
              if (!name.trim()) return;
              onSave({
                id: `cres_${Date.now()}`,
                name: name.trim(),
                max,
                current: max,
                ...(dieSize ? { dieSize } : {}),
                recharge,
                description: description.trim() || undefined,
              });
              setName('');
              setDescription('');
              onClose();
            }}
            className="rounded bg-accent px-4 py-1 font-bold text-on-accent"
          >
            Add Pool
          </button>
        </div>
      </div>
    </div>
  );
}

export function CustomConditionModal({
  open,
  onClose,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (cond: CustomConditionEntry, saveToHomebrew: boolean) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [reminder, setReminder] = useState('');
  const [modifiers, setModifiers] = useState<CustomModifier[]>([]);
  const [saveToHomebrew, setSaveToHomebrew] = useState(true);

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

  if (!open) return null;

  return (
    <div data-hoa-modal="true" className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="sheet-paper modal-faction-frame flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl">
        <div className="flex items-center justify-between border-b border-faction-trim/60 bg-chrome px-4 py-2.5 text-chrome-ink">
          <h3 className="font-sheet-serif text-sm font-bold uppercase tracking-wider text-faction-secondary">
            Create Custom Condition / Buff
          </h3>
          <button type="button" onClick={onClose} className="rounded p-1 text-chrome-muted hover:text-chrome-ink">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} placeholder="Condition / Aura Name (e.g. Bloodlust, Blessing of Kings)" className="w-full rounded border border-border-strong bg-surface px-2.5 py-1.5 font-bold text-ink" />
          <input type="text" value={reminder} onChange={(e) => setReminder(e.target.value)} placeholder="Short mechanical reminder (optional)..." className="w-full rounded border border-border-subtle bg-surface px-2.5 py-1 text-ink" />
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Full condition description..." className="w-full rounded border border-border-subtle bg-surface p-2 text-xs" />
          <ModifierListBuilder
            modifiers={modifiers}
            defaultSourceLabel={name || 'Custom Condition'}
            showActiveWhen={false}
            onChange={setModifiers}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border-subtle bg-elevated px-4 py-2.5 text-xs">
          <label className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <input type="checkbox" checked={saveToHomebrew} onChange={(e) => setSaveToHomebrew(e.target.checked)} className="accent-accent" />
            Save to Campaign Homebrew Library
          </label>
          <button
            type="button"
            onClick={() => {
              if (!name.trim()) return;
              onSave(
                {
                  id: `ccond_${Date.now()}`,
                  name: name.trim(),
                  active: true,
                  description: description.trim() || 'Custom status effect.',
                  ...(reminder.trim() ? { reminders: [reminder.trim()] } : {}),
                  modifiers: modifiers.map((m) => ({ ...m, sourceLabel: m.sourceLabel || name.trim() })),
                },
                saveToHomebrew
              );
              setName('');
              setDescription('');
              setReminder('');
              setModifiers([]);
              onClose();
            }}
            className="inline-flex items-center gap-1 rounded bg-accent px-4 py-1.5 font-bold text-on-accent"
          >
            <Sparkles className="h-3.5 w-3.5" /> Add &amp; Activate
          </button>
        </div>
      </div>
    </div>
  );
}
