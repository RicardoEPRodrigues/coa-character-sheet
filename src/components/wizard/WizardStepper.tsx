import { Check } from 'lucide-react';

/** Numbered step indicator shared by the hero builder and the level-up wizard. */
export function WizardStepper({
  steps,
  current,
  onSelect,
}: {
  steps: readonly string[];
  current: number;
  onSelect: (index: number) => void;
}) {
  return (
    <ol className="flex items-center gap-2 overflow-x-auto border-b border-border-subtle px-5 py-3" aria-label="Steps">
      {steps.map((raw, idx) => {
        const label = raw.replace(/^\d+\.\s*/, '');
        const done = idx < current;
        const active = idx === current;
        return (
          <li key={raw} className="flex shrink-0 items-center gap-2">
            {idx > 0 && <span className={`h-px w-6 ${done || active ? 'bg-accent' : 'bg-border-strong'}`} aria-hidden="true" />}
            <button
              type="button"
              onClick={() => onSelect(idx)}
              aria-current={active ? 'step' : undefined}
              className={`flex items-center gap-2 rounded-md px-1.5 py-1 text-sm transition hover:bg-elevated ${
                active ? 'font-semibold text-ink' : done ? 'text-ink-secondary' : 'text-ink-muted'
              }`}
            >
              <span
                className={`flex h-6 w-6 items-center justify-center rounded-full border text-xs font-bold ${
                  active
                    ? 'border-accent bg-accent text-on-accent'
                    : done
                      ? 'border-accent bg-accent-soft text-accent-text'
                      : 'border-border-strong text-ink-muted'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </span>
              {label}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
