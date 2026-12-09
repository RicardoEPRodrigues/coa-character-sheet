import type { ReactNode } from 'react';
import type { ItemRarity } from '../../types/index.js';
import { CrestImage, type FallbackEmblemKey } from '../../themes/FallbackEmblems.js';
import { rarityBorderClass } from '../shared/sheetUtils.js';

export type GrimoireIconKind =
  | 'swords'
  | 'shield'
  | 'alert'
  | 'spark'
  | 'skills'
  | 'quill'
  | 'gear'
  | 'coins'
  | 'anvil'
  | 'grimoire'
  | 'star'
  | 'heart'
  | 'banner'
  | 'portrait'
  | 'lightning'
  | 'boot';

/** Retired decorative hooks, kept as no-ops so page markup stays stable. */
export function SheetCornerFiligree() {
  return null;
}

export function BannerCornerFiligree() {
  return null;
}

export function WowBannerFiligree() {
  return null;
}

/**
 * Compact race nameplate used at the top of the Gear, Powers and Bio pages.
 * Race colours appear only here and in the Core page nameplate.
 */
export function PageNameplate({
  name,
  pageLabel,
  crestRelPath,
  fallbackKey = 'default',
  rightSlot,
}: {
  name: string;
  pageLabel: string;
  crestRelPath?: string;
  fallbackKey?: FallbackEmblemKey;
  rightSlot?: ReactNode;
}) {
  return (
    <div className="nameplate flex items-center gap-3 px-4 py-3">
      {crestRelPath && (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 border-race-trim bg-black/20">
          <CrestImage relPath={crestRelPath} fallbackKey={fallbackKey} alt="" className="h-8 w-8 object-contain" />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="nameplate-lineage flex items-center gap-2">
          <span className="nameplate-gem h-1.5 w-1.5" />
          {pageLabel}
        </div>
        <div className="nameplate-name mt-0.5 truncate text-xl">{name}</div>
      </div>
      {rightSlot}
    </div>
  );
}

export function SheetPaperFrame({
  className = '',
  children,
  modals,
}: {
  raceCrestRelPath?: string;
  fallbackKey?: FallbackEmblemKey;
  className?: string;
  children: ReactNode;
  modals?: ReactNode;
}) {
  return (
    <div className={`sheet-paper ${className}`}>
      <div className="sheet-grid-scope space-y-4">{children}</div>
      {modals}
    </div>
  );
}

export function GrimoireIcon({
  kind,
  className = 'h-4 w-4 shrink-0',
}: {
  kind: GrimoireIconKind;
  className?: string;
}) {
  switch (kind) {
    case 'swords':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M14.5 3.5L20.5 3.5L20.5 9.5L10 20L4 14L14.5 3.5Z" />
          <path d="M6.5 16.5L3.5 19.5" />
          <path d="M9.5 3.5L3.5 3.5L3.5 9.5L7.5 13.5" />
          <path d="M17.5 16.5L20.5 19.5" />
          <path d="M14.5 16.5L19 12" />
        </svg>
      );
    case 'shield':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 3L19 6V12C19 16.4 15.9 19.9 12 21C8.1 19.9 5 16.4 5 12V6L12 3Z" />
          <path d="M12 7V17" />
          <path d="M8.5 11H15.5" />
        </svg>
      );
    case 'alert':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <polygon points="12,3 21,19 3,19" />
          <path d="M12 9V13.5" />
          <circle cx="12" cy="16.5" r="0.7" fill="currentColor" />
        </svg>
      );
    case 'spark':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 2.5L14.6 9.4L21.5 12L14.6 14.6L12 21.5L9.4 14.6L2.5 12L9.4 9.4L12 2.5Z" />
        </svg>
      );
    case 'skills':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="8.5" />
          <polygon points="12,6.5 14.2,10.8 18.8,11.4 15.4,14.5 16.3,19 12,16.8 7.7,19 8.6,14.5 5.2,11.4 9.8,10.8" />
        </svg>
      );
    case 'quill':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M20 4C14 4 8.5 8.5 6 16L4 20L8 18C15.5 15.5 20 10 20 4Z" />
          <path d="M15 9L4 20" />
        </svg>
      );
    case 'gear':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M6 7H18L19.5 20H4.5L6 7Z" />
          <path d="M9 7V5.5C9 4.1 10.3 3 12 3C13.7 3 15 4.1 15 5.5V7" />
          <path d="M8.5 12H15.5" />
        </svg>
      );
    case 'coins':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <ellipse cx="9.5" cy="8" rx="5.5" ry="2.5" />
          <path d="M4 8V13C4 14.4 6.5 15.5 9.5 15.5C12.5 15.5 15 14.4 15 13V8" />
          <path d="M15 11.5C17.8 11.8 20 12.8 20 14V18C20 19.3 17.5 20.5 14.5 20.5C12.1 20.5 10.1 19.8 9.3 18.8" />
        </svg>
      );
    case 'anvil':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M3 8H19L21 10.5C18.5 11.8 16.5 12.2 15 12.5V16L18 19H6L9 16V12.5C6.5 12.2 4.5 10.5 3 8Z" />
        </svg>
      );
    case 'grimoire':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M4 5.5C4 4.1 5.1 3 6.5 3H19.5V19H6.5C5.1 19 4 20.1 4 21.5V5.5Z" />
          <path d="M4 19.5V21H19.5" />
          <path d="M12 7L13.3 10L16.5 11L13.3 12L12 15L10.7 12L7.5 11L10.7 10L12 7Z" />
        </svg>
      );
    case 'star':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <polygon points="12,3 14.7,9 21,9.6 16.2,13.9 17.6,20.2 12,16.8 6.4,20.2 7.8,13.9 3,9.6 9.3,9" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M12 20.5C12 20.5 4 14.8 4 9.2C4 6.4 6.2 4.5 8.8 4.5C10.4 4.5 11.4 5.3 12 6.5C12.6 5.3 13.6 4.5 15.2 4.5C17.8 4.5 20 6.4 20 9.2C20 14.8 12 20.5 12 20.5Z" />
        </svg>
      );
    case 'banner':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M6 3H18V20L12 16L6 20V3Z" />
          <path d="M4 3H20" />
        </svg>
      );
    case 'portrait':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <circle cx="12" cy="10" r="3" />
          <path d="M7.5 18C8.6 15.8 10.2 14.8 12 14.8C13.8 14.8 15.4 15.8 16.5 18" />
        </svg>
      );
    case 'lightning':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <polygon points="13,2 4.5,13.5 11.5,13.5 10.5,22 19.5,10.5 12.5,10.5" />
        </svg>
      );
    case 'boot':
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M6 4H12V13.5L18.5 15.5C19.4 15.8 20 16.6 20 17.5V19H5V16L6 15V4Z" />
        </svg>
      );
  }
}

export function GrimoireSectionHeader({
  title,
  icon,
  leadingNode,
  accent = 'ornament',
  rightSlot,
  className = '',
}: {
  title: string;
  icon?: GrimoireIconKind;
  leadingNode?: ReactNode;
  /** @deprecated layout is always left-aligned now */
  align?: 'center' | 'split';
  accent?: 'ornament' | 'class';
  /** @deprecated */
  variant?: 'bar' | 'ribbon';
  rightSlot?: ReactNode;
  className?: string;
}) {
  void accent;
  return (
    <div className={`flex flex-wrap items-center justify-between gap-2 border-b border-border-subtle pb-2 ${className}`}>
      <div className="flex min-w-0 items-center gap-2">
        {leadingNode ?? (icon && <GrimoireIcon kind={icon} className="h-4 w-4 shrink-0 text-accent-text" />)}
        <h3 className="section-title truncate">{title}</h3>
      </div>
      {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
    </div>
  );
}

export function WowIconSlot({
  size = 'md',
  rarity,
  children,
  className = '',
}: {
  size?: 'sm' | 'md' | 'lg';
  rarity?: ItemRarity;
  children: ReactNode;
  className?: string;
}) {
  const sizeClass =
    size === 'sm' ? 'h-10 w-10' : size === 'lg' ? 'h-12 w-12' : 'h-11 w-11';
  const borderClass = rarity ? `border-2 ${rarityBorderClass(rarity)}` : 'border border-border-strong';

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-md bg-inset ${sizeClass} ${borderClass} ${className}`}
    >
      <div className="relative z-10 flex h-full w-full items-center justify-center p-1.5">
        {children}
      </div>
    </div>
  );
}

export function HeraldicAcShield({
  title,
  children,
  topRight,
}: {
  title?: string;
  children: ReactNode;
  topRight?: ReactNode;
}) {
  return (
    <div
      title={title}
      className="relative flex min-h-[132px] flex-col items-center justify-center px-3 py-3 text-center"
    >
      <svg
        viewBox="0 0 132 146"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <path
          d="M66 6L124 22V68C124 106 98 130 66 141C34 130 8 106 8 68V22L66 6Z"
          fill="var(--surface)"
          stroke="var(--accent)"
          strokeWidth="3.2"
        />
        <path
          d="M66 12L118 26.5V68C118 102 94.5 123.5 66 134C37.5 123.5 14 102 14 68V26.5L66 12Z"
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />
      </svg>

      {topRight && <div className="absolute right-2.5 top-2.5 z-20">{topRight}</div>}

      <div className="relative z-10 flex w-full flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}
