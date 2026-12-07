import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import type { CompendiumEntry } from '../../engine/index.js';
import { useInspectorStore, type InspectorAction } from '../../store/useInspectorStore.js';

export function RuleTrigger({
  entry,
  actions,
  children,
  className = '',
}: {
  entry: CompendiumEntry | null;
  actions?: InspectorAction[];
  children: ReactNode;
  className?: string;
}) {
  const triggerRef = useRef<HTMLSpanElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [hovered, setHovered] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; visible: boolean }>({
    top: 0,
    left: 0,
    visible: false,
  });

  const openInspector = useInspectorStore((s) => s.openInspector);

  const updatePosition = () => {
    const trig = triggerRef.current;
    const tip = tooltipRef.current;
    if (!trig || !tip) return;

    const r = trig.getBoundingClientRect();
    const tw = tip.offsetWidth || 300;
    const th = tip.offsetHeight || 130;
    const pad = 10;

    let left = r.left + r.width / 2 - tw / 2;
    left = Math.max(pad, Math.min(window.innerWidth - tw - pad, left));

    // Prefer above trigger; flip below if insufficient space at top
    let top = r.top - th - 8;
    if (top < pad) {
      top = Math.min(window.innerHeight - th - pad, r.bottom + 8);
    }

    setCoords({ top, left, visible: true });
  };

  useLayoutEffect(() => {
    if (!hovered) return;
    updatePosition();
  }, [hovered, entry]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!entry) {
    return <span className={className}>{children}</span>;
  }

  return (
    <span
      ref={triggerRef}
      onMouseEnter={() => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => setHovered(true), 160);
      }}
      onMouseLeave={() => {
        if (timerRef.current) clearTimeout(timerRef.current);
        setHovered(false);
        setCoords((c) => ({ ...c, visible: false }));
      }}
      onClick={(e) => {
        const target = e.target as HTMLElement;
        // Let nested interactive controls (like Remove trash icon or Cast button) handle themselves
        if (target.closest('button, input, select, a') && !target.closest('[data-rule-click]')) {
          return;
        }
        e.stopPropagation();
        setHovered(false);
        openInspector(entry, actions);
      }}
      className={`cursor-pointer ${className}`}
    >
      {children}
      {hovered &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              opacity: coords.visible ? 1 : 0,
            }}
            className="no-print pointer-events-none z-[70] w-80 max-w-[90vw] overflow-hidden rounded-lg border-[1.5px] border-border-strong bg-surface text-left text-ink shadow-2xl transition-opacity duration-100"
          >
            <div className="flex items-center justify-between gap-2 border-b border-border-subtle bg-elevated px-3 py-2">
              <div className="min-w-0">
                <div className="font-sheet-serif truncate text-sm font-bold text-ink">{entry.name}</div>
                <div className="truncate text-xs text-ink-muted">{entry.subtitle}</div>
              </div>
              {entry.sourceTag && (
                <span className="shrink-0 rounded border border-border-subtle bg-canvas px-1.5 py-0.5 text-xs font-bold text-ink-secondary">
                  {entry.sourceTag}
                </span>
              )}
            </div>
            <div className="space-y-1.5 px-3 py-2.5 text-sm">
              {entry.badges.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {entry.badges.slice(0, 4).map((b) => (
                    <span
                      key={b}
                      className="rounded bg-accent-soft px-1.5 py-0.5 text-xs font-bold uppercase text-accent"
                    >
                      {b}
                    </span>
                  ))}
                </div>
              )}
              <p className="leading-snug text-ink-secondary">{entry.summary}</p>
              <div className="text-xs font-semibold uppercase tracking-wide text-ink-muted">
                Click to inspect full rule
              </div>
            </div>
          </div>,
          document.body
        )}
    </span>
  );
}
