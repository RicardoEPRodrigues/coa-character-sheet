import type { ReactNode } from 'react';
import type { ItemRarity } from '../../types/index.js';
import { resolveImageUrl, WOW_UI_ASSET_PATHS } from '../../themes/assetResolver.js';
import { CrestImage, type FallbackEmblemKey } from '../../themes/FallbackEmblems.js';
import { getHeritageMotifFamily, type HeritageMotifFamily } from '../../themes/themeRegistry.js';
import { useThemeStore } from '../../store/useThemeStore.js';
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

function CornerSvg({ className, motif }: { className: string; motif: HeritageMotifFamily }) {
  if (motif === 'minimal') return null;

  const stroke = 'var(--ornament-metal, var(--banner-trim))';
  const jewel = 'var(--jewel-accent, var(--banner-trim))';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      aria-hidden="true"
      className={`grimoire-only pointer-events-none h-8 w-8 ${className}`}
    >
      {motif === 'elven' && (
        <>
          <path d="M4 34C4 16 10 8 28 5C22 9 18 14 16 20C14 14 10 10 5 8" stroke={stroke} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M10 34C10 21 15 14 34 11" stroke={stroke} strokeWidth="1.2" strokeOpacity="0.65" strokeLinecap="round" />
          <path d="M9 4L13 9L9 14L5 9Z" fill={jewel} stroke={stroke} strokeWidth="0.9" />
        </>
      )}

      {motif === 'runic' && (
        <>
          <path d="M4 34V12L12 4H34" stroke={stroke} strokeWidth="2.4" strokeLinecap="square" />
          <path d="M9 30V15L15 9H30" stroke={stroke} strokeWidth="1.2" strokeOpacity="0.7" />
          <path d="M6 19L12 13L18 19" stroke={stroke} strokeWidth="1.4" />
          <polygon points="10,4 14,8 10,12 6,8" fill={jewel} stroke={stroke} strokeWidth="1" />
        </>
      )}

      {motif === 'heraldic' && (
        <>
          <path d="M4 34V14C4 8 8 4 14 4H34" stroke={stroke} strokeWidth="2.1" strokeLinecap="round" />
          <path d="M9 28V16C9 12 12 9 16 9H28" stroke={stroke} strokeWidth="1.2" strokeOpacity="0.65" />
          <path d="M9 4L14 6.5V11C14 13.8 11.7 15.8 9 16.8C6.3 15.8 4 13.8 4 11V6.5L9 4Z" fill={jewel} stroke={stroke} strokeWidth="1" />
        </>
      )}

      {motif === 'tribal' && (
        <>
          <path d="M4 34V18H10V10H18V4H34" stroke={stroke} strokeWidth="2.2" strokeLinejoin="miter" />
          <path d="M8 29V21H14V14H21V8H29" stroke={stroke} strokeWidth="1.1" strokeOpacity="0.65" />
          <polygon points="9,4 14,9 9,14 4,9" fill={jewel} stroke={stroke} strokeWidth="1" />
        </>
      )}

      {motif === 'imperial' && (
        <>
          <path d="M4 34V10H14V16H10V22H4" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M34 4H10V10H22V6H28V4" stroke={stroke} strokeWidth="1.9" strokeLinejoin="round" />
          <circle cx="9" cy="9" r="3.2" fill={jewel} stroke={stroke} strokeWidth="1" />
        </>
      )}

      {motif === 'crystalline' && (
        <>
          <path d="M4 34L8 12L12 8L34 4" stroke={stroke} strokeWidth="2" strokeLinejoin="round" />
          <path d="M10 30L14 16L16 14L30 10" stroke={stroke} strokeWidth="1.2" strokeOpacity="0.65" />
          <polygon points="10,3 15,10 10,17 5,10" fill={jewel} stroke={stroke} strokeWidth="1" />
        </>
      )}

      {motif === 'clockwork' && (
        <>
          <path d="M4 34V11C4 7 7 4 11 4H34" stroke={stroke} strokeWidth="2.2" />
          <path d="M9 31V13C9 10.5 10.5 9 13 9H31" stroke={stroke} strokeWidth="1.1" strokeOpacity="0.65" strokeDasharray="3 2" />
          <circle cx="9" cy="9" r="4" fill={jewel} stroke={stroke} strokeWidth="1.2" />
          <circle cx="9" cy="9" r="1.4" fill="var(--bg-surface)" />
        </>
      )}
    </svg>
  );
}

export function SheetCornerFiligree() {
  const themeId = useThemeStore((s) => s.themeId);
  const motif = getHeritageMotifFamily(themeId);
  if (motif === 'minimal') return null;

  return (
    <>
      <CornerSvg motif={motif} className="absolute left-3 top-3 z-10" />
      <CornerSvg motif={motif} className="absolute right-3 top-3 z-10 -scale-x-100" />
      <CornerSvg motif={motif} className="absolute bottom-3 left-3 z-10 -scale-y-100" />
      <CornerSvg motif={motif} className="absolute bottom-3 right-3 z-10 -scale-x-100 -scale-y-100" />
    </>
  );
}

export function BannerCornerFiligree() {
  const themeId = useThemeStore((s) => s.themeId);
  const motif = getHeritageMotifFamily(themeId);
  if (motif === 'minimal') return null;

  const shapeClass =
    motif === 'clockwork' || motif === 'imperial'
      ? 'rounded-full'
      : motif === 'runic' || motif === 'tribal'
        ? 'rotate-45 rounded-none'
        : 'rotate-45 rounded-[1px]';

  const studClass = `grimoire-only pointer-events-none absolute h-2 w-2 border border-ornament bg-jewel shadow-xs ${shapeClass}`;
  return (
    <>
      <span className={`${studClass} left-1.5 top-1.5`} aria-hidden="true" />
      <span className={`${studClass} right-1.5 top-1.5`} aria-hidden="true" />
      <span className={`${studClass} bottom-1.5 left-1.5`} aria-hidden="true" />
      <span className={`${studClass} bottom-1.5 right-1.5`} aria-hidden="true" />
    </>
  );
}

export function SheetPaperFrame({
  raceCrestRelPath,
  fallbackKey = 'default',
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
    <div className={`sheet-paper sheet-paper-framed rounded-xl p-6 sm:p-8 ${className}`}>
      <SheetCornerFiligree />

      {raceCrestRelPath && (
        <div
          aria-hidden="true"
          className="grimoire-only sheet-watermark-print-hide pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden rounded-xl"
        >
          <CrestImage
            relPath={raceCrestRelPath}
            fallbackKey={fallbackKey}
            alt=""
            className="h-[420px] w-[420px] max-w-[65%] object-contain opacity-[0.07]"
          />
        </div>
      )}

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

function MotifFlourish({ motif }: { motif: HeritageMotifFamily }) {
  if (motif === 'minimal') return null;

  const stroke = 'var(--ornament-metal, var(--banner-trim))';
  const fill = 'var(--jewel-accent, var(--banner-trim))';

  return (
    <svg viewBox="0 0 14 14" fill="none" aria-hidden="true" className="grimoire-only h-2.5 w-2.5 shrink-0">
      {motif === 'elven' ? (
        <path d="M7 1C9.5 4.5 9.5 9.5 7 13C4.5 9.5 4.5 4.5 7 1Z" fill={fill} stroke={stroke} strokeWidth="1.2" />
      ) : motif === 'imperial' || motif === 'clockwork' ? (
        <circle cx="7" cy="7" r="4.5" fill={fill} stroke={stroke} strokeWidth="1.3" />
      ) : motif === 'crystalline' ? (
        <polygon points="7,1 12,5 10,12 4,12 2,5" fill={fill} stroke={stroke} strokeWidth="1.2" />
      ) : (
        <polygon points="7,1 13,7 7,13 1,7" fill={fill} stroke={stroke} strokeWidth="1.3" />
      )}
    </svg>
  );
}

export function GrimoireSectionHeader({
  title,
  icon,
  leadingNode,
  align = 'center',
  accent = 'ornament',
  variant = 'bar',
  rightSlot,
  className = '',
}: {
  title: string;
  icon?: GrimoireIconKind;
  leadingNode?: ReactNode;
  align?: 'center' | 'split';
  accent?: 'ornament' | 'class';
  variant?: 'bar' | 'ribbon';
  rightSlot?: ReactNode;
  className?: string;
}) {
  const themeId = useThemeStore((s) => s.themeId);
  const motif = getHeritageMotifFamily(themeId);
  const isMinimal = motif === 'minimal';
  const titleColor = isMinimal ? (accent === 'class' ? 'text-class-ink' : 'text-ink') : 'text-inherit';
  const iconColor = isMinimal ? (accent === 'class' ? 'text-class-ink' : 'text-accent') : 'text-inherit';
  const plaqueClass = isMinimal ? '' : variant === 'ribbon' ? 'wow-header-plaque' : 'wow-section-bar';
  const titleSizeClass =
    variant === 'ribbon' ? 'text-sm tracking-[0.12em]' : 'text-[13px] tracking-[0.12em]';

  if (align === 'split') {
    const borderClass =
      accent === 'class'
        ? 'border-b-2 border-class-vibrant pb-1.5'
        : isMinimal
          ? 'border-b border-ornament/55 pb-1.5'
          : 'pb-1';
    return (
      <div className={className}>
        <div className={`flex flex-wrap items-center justify-between gap-2 ${borderClass}`}>
          <div className={`flex min-w-0 items-center gap-2 ${plaqueClass}`}>
            {leadingNode ?? (icon && <GrimoireIcon kind={icon} className={`h-4 w-4 shrink-0 ${iconColor}`} />)}
            <span className={`font-sheet-serif truncate font-bold uppercase ${titleSizeClass} ${titleColor}`}>
              {title}
            </span>
            <MotifFlourish motif={motif} />
          </div>
          {rightSlot && <div className="flex flex-wrap items-center gap-2">{rightSlot}</div>}
        </div>
        {!isMinimal && (
          <div className="wow-divider-strip grimoire-only mt-1.5 w-full" aria-hidden="true" />
        )}
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 pb-1 ${className}`}>
      <div className={isMinimal ? 'grimoire-rule flex-1' : 'wow-divider-strip flex-1'} />
      <div className={`flex items-center gap-2 ${plaqueClass}`}>
        <MotifFlourish motif={motif} />
        {leadingNode ?? (icon && <GrimoireIcon kind={icon} className={`h-4 w-4 shrink-0 ${iconColor}`} />)}
        <span className={`font-sheet-serif font-bold uppercase ${titleSizeClass} ${titleColor}`}>
          {title}
        </span>
        <MotifFlourish motif={motif} />
      </div>
      <div className={isMinimal ? 'grimoire-rule flex-1' : 'wow-divider-strip flex-1'} />
    </div>
  );
}

export function WowBannerFiligree() {
  return (
    <img
      src={resolveImageUrl(WOW_UI_ASSET_PATHS.specFiligree)}
      alt=""
      aria-hidden="true"
      className="grimoire-only pointer-events-none absolute -right-2 -top-2 h-28 w-auto select-none object-contain opacity-30 sm:h-32"
    />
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
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded bg-inset shadow-sm ${sizeClass} ${borderClass} ${className}`}
    >
      <img
        src={resolveImageUrl(WOW_UI_ASSET_PATHS.slotBg)}
        alt=""
        aria-hidden="true"
        className="grimoire-only pointer-events-none absolute inset-0 h-full w-full object-cover opacity-100"
      />
      <div className="relative z-10 flex h-full w-full items-center justify-center p-1.5">
        {children}
      </div>
      <img
        src={resolveImageUrl(WOW_UI_ASSET_PATHS.slotFrame)}
        alt=""
        aria-hidden="true"
        className="grimoire-only pointer-events-none absolute inset-0 z-20 h-full w-full object-fill opacity-100"
      />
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
          fill="var(--bg-surface)"
          stroke="var(--ornament-metal, var(--border-strong))"
          strokeWidth="3.2"
        />
        <path
          d="M66 12L118 26.5V68C118 102 94.5 123.5 66 134C37.5 123.5 14 102 14 68V26.5L66 12Z"
          fill="none"
          stroke="var(--border-strong)"
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />
        <polygon
          points="66,2 71,7 66,12 61,7"
          fill="var(--jewel-accent, var(--banner-trim))"
          stroke="var(--ornament-metal, var(--border-strong))"
          strokeWidth="1"
          className="grimoire-only"
        />
      </svg>

      {topRight && <div className="absolute right-2.5 top-2.5 z-20">{topRight}</div>}

      <div className="relative z-10 flex w-full flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}
