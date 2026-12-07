export const QUOTA_EXCEEDED_MESSAGE =
  'Browser storage is full (localStorage quota exceeded). Click Save Backup (.json), remove unused heroes, or use smaller portrait images.';

const memoryFallbackStore = new Map<string, string>();
let usingMemoryFallback = false;

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: string; code?: number };
  return (
    candidate.name === 'QuotaExceededError' ||
    candidate.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    candidate.code === 22 ||
    candidate.code === 1014
  );
}

export function isStorageSecurityError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const candidate = err as { name?: string; code?: number };
  return (
    candidate.name === 'SecurityError' ||
    candidate.name === 'InvalidAccessError' ||
    candidate.code === 18
  );
}

export function isUsingMemoryFallback(): boolean {
  return usingMemoryFallback || !isLocalStorageAvailable();
}

export function isLocalStorageAvailable(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const probeKey = '__hoa_ls_probe__';
    localStorage.setItem(probeKey, '1');
    localStorage.removeItem(probeKey);
    return true;
  } catch (err) {
    if (isStorageSecurityError(err)) {
      usingMemoryFallback = true;
      return false;
    }
    return true;
  }
}

export function safeGetLocalStorageItem(key: string): string | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const val = localStorage.getItem(key);
      if (val !== null) return val;
    }
  } catch (err) {
    if (isStorageSecurityError(err)) {
      usingMemoryFallback = true;
    }
  }
  return memoryFallbackStore.get(key) ?? null;
}

/**
 * Writes a key to browser localStorage, falling back to in-memory session storage
 * if strict file:// privacy settings block localStorage, and surfacing a friendly
 * recovery message if browser storage quota is exceeded.
 */
export function safeSetLocalStorageItem(key: string, value: string): void {
  try {
    if (typeof localStorage === 'undefined') {
      usingMemoryFallback = true;
      memoryFallbackStore.set(key, value);
      return;
    }
    localStorage.setItem(key, value);
    memoryFallbackStore.set(key, value);
  } catch (err) {
    if (isQuotaExceededError(err)) {
      throw new Error(QUOTA_EXCEEDED_MESSAGE);
    }
    if (isStorageSecurityError(err)) {
      usingMemoryFallback = true;
      memoryFallbackStore.set(key, value);
      return;
    }
    throw err;
  }
}

export function safeRemoveLocalStorageItem(key: string): void {
  memoryFallbackStore.delete(key);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(key);
    }
  } catch (err) {
    if (isStorageSecurityError(err)) {
      usingMemoryFallback = true;
      return;
    }
    throw err;
  }
}

export function clearMemoryFallbackStorage(): void {
  memoryFallbackStore.clear();
  usingMemoryFallback = false;
}
