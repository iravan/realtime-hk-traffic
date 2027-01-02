const MAX_MEMORY_ENTRIES = 4096;

interface CacheEntry {
  value: string;
  /** Expiration timestamp in ms since epoch, or null for no expiry. */
  expiresAt: number | null;
}

class MemoryTtlCache {
  private readonly store = new Map<string, CacheEntry>();

  get(key: string): string | null {
    const entry = this.store.get(key);
    if (!entry) return null;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return null;
    }
    return entry.value;
  }

  set(key: string, value: string): void {
    this.pruneIfNeeded();
    this.store.set(key, { value, expiresAt: null });
  }

  setEx(key: string, value: string, ttlSecs: number): void {
    this.pruneIfNeeded();
    const expiresAt = Date.now() + ttlSecs * 1000;
    this.store.set(key, { value, expiresAt });
  }

  exists(key: string): boolean {
    const entry = this.store.get(key);
    if (!entry) return false;
    if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
      this.store.delete(key);
      return false;
    }
    return true;
  }

  private pruneIfNeeded(): void {
    if (this.store.size < MAX_MEMORY_ENTRIES) return;
    const now = Date.now();
    for (const [k, entry] of this.store) {
      if (entry.expiresAt !== null && entry.expiresAt <= now) {
        this.store.delete(k);
      }
    }
    if (this.store.size >= MAX_MEMORY_ENTRIES) {
      // Drop expiring entries first under heavy load, preserving persistent keys.
      for (const [k, entry] of this.store) {
        if (entry.expiresAt !== null) {
          this.store.delete(k);
        }
      }
    }
  }
}

const globalForServer = globalThis as typeof globalThis & {
  __hkTrafficCache?: MemoryTtlCache;
  __hkTrafficInflight?: Map<string, Promise<unknown>>;
};

export const cache: MemoryTtlCache =
  globalForServer.__hkTrafficCache ?? (globalForServer.__hkTrafficCache = new MemoryTtlCache());

const inflight: Map<string, Promise<unknown>> =
  globalForServer.__hkTrafficInflight ??
  (globalForServer.__hkTrafficInflight = new Map<string, Promise<unknown>>());

/**
 * Coalesces concurrent async calls sharing the same key so upstream feeds only
 * receive one request on a cache miss.
 */
export async function singleflight<T>(key: string, work: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key);
  if (existing) {
    return existing as Promise<T>;
  }
  const promise = work().finally(() => {
    inflight.delete(key);
  });
  inflight.set(key, promise);
  return promise;
}
