import { BookOpen, Check, Plus, Shield, Trash2, X } from 'lucide-react';
import { getClassById, getFeatById } from '../../engine/index.js';
import { useInspectorStore } from '../../store/useInspectorStore.js';
import { useProfileStore } from '../../store/useProfileStore.js';

export function RuleInspectorDrawer() {
  const entry = useInspectorStore((s) => s.inspectedEntry);
  const customActions = useInspectorStore((s) => s.inspectedActions);
  const closeInspector = useInspectorStore((s) => s.closeInspector);

  const activeCharacter = useProfileStore((s) => s.activeCharacter);
  const updateActiveCharacter = useProfileStore((s) => s.updateActiveCharacter);

  if (!entry) return null;

  const builtInActions: { label: string; variant: 'primary' | 'danger' | 'neutral'; onClick: () => void }[] = [];

  if (activeCharacter && customActions.length === 0) {
    if (entry.category === 'spell') {
      const known = activeCharacter.knownSpellIds.includes(entry.refId);
      builtInActions.push({
        label: known ? 'Remove from Grimoire' : 'Add Spell to Grimoire',
        variant: known ? 'danger' : 'primary',
        onClick: () =>
          updateActiveCharacter((prev) => ({
            ...prev,
            knownSpellIds: known
              ? prev.knownSpellIds.filter((id) => id !== entry.refId)
              : [...prev.knownSpellIds, entry.refId],
            preparedSpellIds: known
              ? prev.preparedSpellIds.filter((id) => id !== entry.refId)
              : [...prev.preparedSpellIds, entry.refId],
          })),
      });
    } else if (entry.category === 'talent') {
      const hasFeat = activeCharacter.featIds.includes(entry.refId);
      const featDef = getFeatById(entry.refId);
      builtInActions.push({
        label: hasFeat ? 'Remove Feat / Talent' : 'Add Feat / Talent',
        variant: hasFeat ? 'danger' : 'primary',
        onClick: () =>
          updateActiveCharacter((prev) => {
            if (hasFeat) {
              const nextAsi = { ...prev.featAsiChoices };
              delete nextAsi[entry.refId];
              return { ...prev, featIds: prev.featIds.filter((x) => x !== entry.refId), featAsiChoices: nextAsi };
            }
            const nextAsi = { ...prev.featAsiChoices };
            if (featDef?.asiOptions) {
              nextAsi[entry.refId] = { [featDef.asiOptions.from[0]]: featDef.asiOptions.amount };
            }
            return { ...prev, featIds: [...prev.featIds, entry.refId], featAsiChoices: nextAsi };
          }),
      });
    } else if (entry.category === 'item') {
      builtInActions.push({
        label: 'Add to Equipment (Equipped)',
        variant: 'primary',
        onClick: () =>
          updateActiveCharacter((prev) => ({
            ...prev,
            inventory: [
              ...prev.inventory,
              {
                instanceId: `insp-${Date.now()}`,
                itemId: entry.refId,
                quantity: 1,
                equipped: true,
              },
            ],
          })),
      });
    } else if (entry.category === 'condition') {
      const isActive =
        activeCharacter.activeConditions.includes(entry.refId) ||
        activeCharacter.activeFormId === entry.refId;
      builtInActions.push({
        label: isActive ? 'Deactivate Condition' : 'Activate on Hero',
        variant: isActive ? 'danger' : 'primary',
        onClick: () =>
          updateActiveCharacter((prev) => {
            const exists = prev.activeConditions.includes(entry.refId);
            return {
              ...prev,
              activeConditions: exists
                ? prev.activeConditions.filter((x) => x !== entry.refId)
                : [...prev.activeConditions, entry.refId],
            };
          }),
      });
    } else if (entry.category === 'companion') {
      const pinned = (activeCharacter.activeCompanionIds ?? []).includes(entry.refId);
      builtInActions.push({
        label: pinned ? 'Unpin Companion' : 'Pin Companion to Bio Tab',
        variant: pinned ? 'danger' : 'primary',
        onClick: () =>
          updateActiveCharacter((prev) => ({
            ...prev,
            activeCompanionIds: pinned
              ? (prev.activeCompanionIds ?? []).filter((x) => x !== entry.refId)
              : [...(prev.activeCompanionIds ?? []), entry.refId],
          })),
      });
    } else if (entry.category === 'class_option' && entry.classId && entry.listId) {
      const cls = getClassById(entry.classId);
      if (cls) {
        const hasOpt = activeCharacter.classes.some(
          (c) => c.classId === entry.classId && (c.selectedOptions?.[entry.listId!] ?? []).includes(entry.refId)
        );
        builtInActions.push({
          label: hasOpt ? 'Remove Option' : 'Select Option',
          variant: hasOpt ? 'danger' : 'primary',
          onClick: () =>
            updateActiveCharacter((prev) => ({
              ...prev,
              classes: prev.classes.map((ce) => {
                if (ce.classId !== entry.classId) return ce;
                const cur = ce.selectedOptions?.[entry.listId!] ?? [];
                return {
                  ...ce,
                  selectedOptions: {
                    ...ce.selectedOptions,
                    [entry.listId!]: hasOpt
                      ? cur.filter((x) => x !== entry.refId)
                      : [...cur, entry.refId],
                  },
                };
              }),
            })),
        });
      }
    }
  }

  const actionsToShow = customActions.length > 0 ? customActions : builtInActions;

  return (
    <aside className="no-print fixed bottom-0 right-0 top-12 z-50 flex w-96 max-w-[94vw] flex-col border-l-2 border-faction-trim bg-canvas text-ink shadow-2xl">
      {/* Banner Header */}
      <div className="flex items-start justify-between gap-2 border-b-2 border-banner-trim bg-banner px-4 py-3 text-banner-ink">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-banner-trim">
            <BookOpen className="h-3.5 w-3.5" />
            <span>RULE INSPECTOR · {entry.category.replace(/_/g, ' ')}</span>
          </div>
          <h3 className="font-sheet-serif mt-0.5 text-lg font-bold leading-tight">{entry.name}</h3>
          <p className="text-xs opacity-85">{entry.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={closeInspector}
          className="rounded p-1 opacity-80 hover:bg-chrome-elevated hover:opacity-100"
          title="Close Inspector"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 space-y-3 overflow-y-auto p-4 text-xs">
        {entry.badges.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {entry.badges.map((b) => (
              <span
                key={b}
                className="rounded border border-border-subtle bg-accent-soft px-2 py-0.5 text-[10px] font-bold uppercase text-accent"
              >
                {b}
              </span>
            ))}
          </div>
        )}

        {entry.metaRows.length > 0 && (
          <div className="sheet-card divide-y divide-border-subtle rounded-lg">
            {entry.metaRows.map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-3 px-3 py-1.5 text-[11px]">
                <span className="shrink-0 font-bold uppercase text-ink-muted">{row.label}</span>
                <span className="text-right font-medium text-ink">{row.value}</span>
              </div>
            ))}
          </div>
        )}

        <div className="sheet-card rounded-lg p-3">
          <div className="mb-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">
            Handbook Rules Text
          </div>
          <p className="whitespace-pre-line text-xs leading-relaxed text-ink-secondary">
            {entry.description || entry.summary}
          </p>
        </div>

        {entry.sourceTag && (
          <div className="flex items-center gap-1.5 text-[11px] text-ink-muted">
            <Shield className="h-3.5 w-3.5 text-accent" />
            <span>Source: {entry.sourceTag}</span>
          </div>
        )}
      </div>

      {/* Footer Quick Actions */}
      {actionsToShow.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border-subtle bg-elevated px-4 py-3">
          {actionsToShow.map((act) => (
            <button
              key={act.label}
              type="button"
              onClick={() => act.onClick()}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded px-3 py-1.5 text-xs font-bold transition ${
                act.variant === 'danger'
                  ? 'bg-danger text-on-accent hover:opacity-90'
                  : act.variant === 'neutral'
                    ? 'border border-border-strong bg-surface text-ink hover:bg-inset'
                    : 'bg-accent text-on-accent hover:opacity-90'
              }`}
            >
              {act.variant === 'danger' ? (
                <Trash2 className="h-3.5 w-3.5" />
              ) : act.variant === 'neutral' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>{act.label}</span>
            </button>
          ))}
        </div>
      )}
    </aside>
  );
}
