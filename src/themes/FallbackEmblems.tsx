import { useState } from 'react';
import { resolveImageUrl } from './assetResolver.js';

export type FallbackEmblemKey = 'base-simple' | 'blood_elf' | 'evoker' | 'neutral' | 'default';

export function FallbackEmblem({
  kind = 'default',
  className = 'w-8 h-8',
}: {
  kind?: FallbackEmblemKey;
  className?: string;
}) {
  if (kind === 'blood_elf') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="2.5" opacity="0.7" />
        <path
          d="M32 10C37 19 46 22 49 32C43 30 39 32 36 37C39 42 40 48 32 54C24 48 25 42 28 37C25 32 21 30 15 32C18 22 27 19 32 10Z"
          fill="currentColor"
          opacity="0.88"
        />
        <circle cx="32" cy="27" r="3.5" fill="var(--bg-surface)" />
      </svg>
    );
  }

  if (kind === 'evoker') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <path
          d="M32 8L46 24L56 20L44 44L32 56L20 44L8 20L18 24L32 8Z"
          stroke="currentColor"
          strokeWidth="2.5"
          fill="currentColor"
          fillOpacity="0.2"
        />
        <path d="M32 16L39 32L32 48L25 32L32 16Z" fill="currentColor" />
      </svg>
    );
  }

  if (kind === 'base-simple' || kind === 'neutral') {
    return (
      <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
        <polygon
          points="32,6 54,19 54,45 32,58 10,45 10,19"
          stroke="currentColor"
          strokeWidth="2.5"
          fill="currentColor"
          fillOpacity="0.12"
        />
        <polygon points="32,16 44,32 32,48 20,32" stroke="currentColor" strokeWidth="2" />
        <circle cx="32" cy="32" r="3.5" fill="currentColor" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" fill="none" className={className} aria-hidden="true">
      <path
        d="M32 8L50 16V33C50 44 41 52 32 56C23 52 14 44 14 33V16L32 8Z"
        stroke="currentColor"
        strokeWidth="2.5"
        fill="currentColor"
        fillOpacity="0.15"
      />
      <circle cx="32" cy="30" r="6" fill="currentColor" />
    </svg>
  );
}

export function CrestImage({
  relPath,
  fallbackKey = 'default',
  alt,
  className = 'w-8 h-8 object-contain',
}: {
  relPath?: string;
  fallbackKey?: FallbackEmblemKey;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!relPath || failed) {
    return <FallbackEmblem kind={fallbackKey} className={`${className} text-accent`} />;
  }

  return (
    <img
      src={resolveImageUrl(relPath)}
      alt={alt}
      className={className}
      onError={() => setFailed(true)}
    />
  );
}
