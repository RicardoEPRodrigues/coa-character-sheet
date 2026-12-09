import { useEffect, useRef, useState } from 'react';
import { Pin, RotateCcw } from 'lucide-react';

export function OverridePopover({
  label,
  computedValue,
  overrideValue,
  onSetOverride,
  onClearOverride,
  compact = false,
}: {
  label: string;
  computedValue: number;
  overrideValue?: number;
  onSetOverride: (value: number) => void;
  onClearOverride: () => void;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(String(overrideValue ?? computedValue));
  const ref = useRef<HTMLDivElement>(null);
  const isOverridden = typeof overrideValue === 'number';

  useEffect(() => {
    setDraft(String(overrideValue ?? computedValue));
  }, [overrideValue, computedValue, open]);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div
      ref={ref}
      className={`relative items-center ${
        compact && !isOverridden && !open ? 'hidden group-hover:inline-flex group-focus-within:inline-flex' : 'inline-flex'
      }`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        title={isOverridden ? `${label} overridden (click to edit/reset)` : `Pin manual override for ${label}`}
        className={`no-print inline-flex items-center gap-0.5 rounded px-1 py-0.5 text-[9px] font-bold transition ${
          isOverridden
            ? 'border border-warning bg-accent-soft text-warning'
            : compact
              ? 'text-ink-muted opacity-85 hover:bg-elevated hover:opacity-100'
              : 'border border-border-subtle bg-elevated text-ink-muted hover:border-border-strong hover:text-ink'
        }`}
      >
        <Pin className="h-2.5 w-2.5" />
        {!compact && <span>{isOverridden ? 'Ovrd' : 'Ovrd'}</span>}
      </button>

      {open && (
        <div
          data-hoa-popover="true"
          onClick={(e) => e.stopPropagation()}
          className="absolute right-0 top-full z-50 mt-1 w-52 rounded-md border border-border-strong bg-surface p-2.5 text-left text-xs text-ink shadow-xl"
        >
          <div className="mb-1.5 flex items-center justify-between">
            <span className="font-bold uppercase tracking-wider text-[10px] text-ink-muted">
              Override: {label}
            </span>
            {isOverridden && (
              <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[9px] font-bold text-warning">
                Pinned
              </span>
            )}
          </div>
          <div className="mb-2 text-[11px] text-ink-secondary">
            Current value: <strong className="text-ink">{computedValue}</strong>
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="number"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              className="w-20 rounded border border-border-strong bg-canvas px-2 py-1 text-xs font-bold text-ink"
            />
            <button
              type="button"
              onClick={() => {
                const parsed = Number(draft);
                if (!Number.isNaN(parsed)) {
                  onSetOverride(parsed);
                  setOpen(false);
                }
              }}
              className="flex-1 rounded bg-accent px-2 py-1 text-[11px] font-bold text-on-accent hover:opacity-90"
            >
              Pin
            </button>
          </div>
          {isOverridden && (
            <button
              type="button"
              onClick={() => {
                onClearOverride();
                setOpen(false);
              }}
              className="mt-1.5 inline-flex w-full items-center justify-center gap-1 rounded border border-border-subtle bg-elevated px-2 py-1 text-[11px] font-semibold text-ink hover:border-border-strong"
            >
              <RotateCcw className="h-3 w-3" /> Reset to Auto
            </button>
          )}
        </div>
      )}
    </div>
  );
}
