import type { ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, User } from 'lucide-react';
import type { FactionId } from '../../types/index.js';
import { useThemeStore } from '../../store/useThemeStore.js';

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
    <ol className="flex items-center gap-4 overflow-x-auto px-6 py-6 lg:px-16" aria-label="Steps">
      {steps.map((raw, idx) => {
        const label = raw.replace(/^\d+\.\s*/, '');
        const done = idx < current;
        const active = idx === current;
        return (
          <li key={raw} className={`flex items-center gap-4 ${idx > 0 ? 'min-w-8 flex-1' : 'shrink-0'}`}>
            {idx > 0 && <span className={`h-px min-w-6 flex-1 ${done || active ? 'bg-accent' : 'bg-border-strong'}`} aria-hidden="true" />}
            <button
              type="button"
              onClick={() => onSelect(idx)}
              aria-current={active ? 'step' : undefined}
              className={`flex shrink-0 items-center gap-2.5 rounded-md py-1 text-[13px] transition ${
                active ? 'font-semibold text-text' : done ? 'text-text' : 'text-text-muted hover:text-text'
              }`}
            >
              <span
                className={`flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] text-xs font-bold ${
                  active
                    ? 'border-accent bg-accent text-on-accent'
                    : done
                      ? 'border-accent text-accent-text'
                      : 'border-border-strong text-text-muted'
                }`}
              >
                {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
              </span>
              <span className="whitespace-nowrap">{label}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Full-screen frame for the guided builder and the level-up wizard: top bar with a back link and
 * title, the stepper, a content column with an optional preview aside, and a footer with navigation.
 */
export function WizardFrame({
  backLabel,
  title,
  titleBadge,
  onClose,
  steps,
  current,
  onSelectStep,
  aside,
  asideTitle = 'Preview',
  nextLabel,
  onBack,
  onNext,
  finishLabel,
  onFinish,
  finishDisabled,
  footerNote,
  scope,
  children,
}: {
  backLabel: string;
  title: string;
  titleBadge?: ReactNode;
  onClose: () => void;
  steps: readonly string[];
  current: number;
  onSelectStep: (index: number) => void;
  aside?: ReactNode;
  asideTitle?: string;
  nextLabel?: string;
  onBack: () => void;
  onNext: () => void;
  finishLabel: string;
  onFinish: () => void;
  finishDisabled?: boolean;
  footerNote?: ReactNode;
  /** Theme attributes to scope the frame to (e.g. the faction picked in the builder). */
  scope?: { faction?: FactionId; theme?: string };
  children: ReactNode;
}) {
  const resolvedMode = useThemeStore((s) => s.resolvedMode);
  const isLast = current >= steps.length - 1;

  return (
    <div
      data-hoa-modal="true"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-faction={scope?.faction}
      data-mode={scope?.faction ? resolvedMode : undefined}
      data-theme={scope?.theme}
      className="no-print fixed inset-0 z-50 flex flex-col bg-bg text-text"
    >
      <header className="flex h-[60px] shrink-0 items-center gap-5 border-b border-border bg-surface px-6 lg:px-8">
        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-2 text-[13px] text-text-muted hover:text-text"
        >
          <ArrowLeft className="h-4 w-4" />
          {backLabel}
        </button>
        <span className="h-6 w-px bg-border" aria-hidden="true" />
        <h2 className="min-w-0 truncate font-display text-base font-bold uppercase tracking-[0.15em] text-text">{title}</h2>
        <div className="flex-1" />
        {titleBadge}
      </header>

      <WizardStepper steps={steps} current={current} onSelect={onSelectStep} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div
          className={`mx-auto grid max-w-[1440px] gap-10 px-6 pb-10 lg:px-16 ${
            aside ? 'xl:grid-cols-[minmax(0,1fr)_340px]' : ''
          }`}
        >
          <div className="min-w-0">{children}</div>
          {aside && (
            <aside className="min-w-0 space-y-4">
              <h3 className="sheet-section-title">{asideTitle}</h3>
              {aside}
            </aside>
          )}
        </div>
      </div>

      <footer className="flex shrink-0 items-center gap-3 border-t border-border bg-surface px-6 py-3 lg:px-16">
        <span className="text-[13px] text-text-muted">
          Step {current + 1} of {steps.length}
        </span>
        {footerNote && <span className="hidden min-w-0 truncate text-xs text-text-muted md:inline">· {footerNote}</span>}
        <div className="flex-1" />
        {current === 0 ? (
          <button type="button" onClick={onClose} className="wow-btn-secondary h-9 px-4 text-[13px] font-medium">
            Cancel
          </button>
        ) : (
          <button type="button" onClick={onBack} className="wow-btn-secondary h-9 px-4 text-[13px] font-medium">
            Back
          </button>
        )}
        {isLast ? (
          <button type="button" onClick={onFinish} disabled={finishDisabled} className="wow-btn-primary h-9 px-4 text-[13px]">
            {finishLabel}
            <Check className="h-4 w-4" />
          </button>
        ) : (
          <button type="button" onClick={onNext} className="wow-btn-primary h-9 px-4 text-[13px]">
            {nextLabel ? `Next: ${nextLabel}` : 'Next'}
            <ArrowRight className="h-4 w-4" />
          </button>
        )}
      </footer>
    </div>
  );
}

/** Hero card used as the live preview in the wizards (mirrors the main-menu hero cards). */
export function HeroPreviewCard({
  name,
  subtitle,
  faction,
  levelBadge,
  stats,
  portrait,
  footer,
}: {
  name: string;
  subtitle: string;
  faction: FactionId;
  levelBadge: ReactNode;
  stats: { label: string; value: ReactNode }[];
  portrait?: string;
  footer?: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-md border border-border bg-surface">
      <div className="relative h-[76px] border-b-2 border-race-trim bg-race-banner">
        <span className="absolute inset-x-4 top-4 flex items-center gap-2" aria-hidden="true">
          <span className="nameplate-gem" />
          <span className="nameplate-rule" />
        </span>
        <span className="absolute right-4 top-2.5 rounded-full border border-race-trim bg-race-banner px-2 py-0.5 text-[11px] font-bold text-race-on-banner">
          {levelBadge}
        </span>
      </div>
      <div className="px-[18px] pb-4">
        <div className="relative -mt-10 flex items-end justify-between">
          <span className="flex h-[76px] w-[76px] items-center justify-center overflow-hidden rounded-full border-[3px] border-race-trim bg-surface-2">
            {portrait ? <img src={portrait} alt="" className="h-full w-full object-cover" /> : <User className="h-8 w-8 text-text-muted" />}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-[11px] capitalize text-text-muted">
            <span className="h-2 w-2 rounded-full bg-accent" />
            {faction}
          </span>
        </div>
        <div className="mt-3 truncate font-display text-lg font-bold tracking-wide text-text" style={{ fontVariant: 'small-caps' }}>
          {name}
        </div>
        <div className="truncate text-xs text-text-muted">{subtitle}</div>
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          {stats.map((s) => (
            <div key={s.label} className="rounded-md bg-surface-2 px-2.5 py-1.5">
              <div className="text-[10px] text-text-muted">{s.label}</div>
              <div className="truncate text-sm font-bold text-text">{s.value}</div>
            </div>
          ))}
        </div>
      </div>
      {footer && <div className="border-t border-border px-[18px] py-2.5 text-[11px] text-text-muted">{footer}</div>}
    </div>
  );
}

/** Small bordered info panel under the wizard preview card. */
export function WizardInfoPanel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-md border border-border bg-surface px-4 py-3.5">
      <div className="mb-2 text-[13px] font-semibold text-text">{title}</div>
      <div className="text-xs leading-relaxed text-text-muted">{children}</div>
    </div>
  );
}

/** Radio indicator used inside selectable option cards. */
export function RadioDot({ on }: { on: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 ${
        on ? 'border-accent' : 'border-border-strong'
      }`}
    >
      {on && <span className="h-2 w-2 rounded-full bg-accent" />}
    </span>
  );
}
