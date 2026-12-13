import { createMemo, createSignal, isPending, onCleanup, type Accessor } from "solid-js";

export type QueryKey = readonly unknown[];

export type QueryOptions<T> = {
  /** Reactive query key; returning null/undefined pauses fetching. */
  key: Accessor<QueryKey | null | undefined>;
  /** Async fetcher receiving an AbortSignal that aborts on key change or cleanup. */
  fn: (ctx: { signal: AbortSignal }) => Promise<T>;
  /** Milliseconds before cached data is considered stale. Default: 30_000 (30s). */
  staleTime?: number;
};

type CacheEntry = {
  data: unknown;
  updatedAt: number;
  inflight?: Promise<unknown>;
};

const cache = new Map<string, CacheEntry>();
const [cacheVersion, setCacheVersion] = createSignal(0);
const [stats, setStats] = createSignal({ hits: 0, misses: 0, prefetches: 0 });

export function hashKey(key: QueryKey): string {
  return JSON.stringify(key);
}

/** Prefetch a query into the SWR cache (used by route hover preloading and manual warming). */
export async function prefetchQuery<T>(
  key: QueryKey,
  fn: (ctx: { signal: AbortSignal }) => Promise<T>,
  staleTime = 30_000,
): Promise<T> {
  const hash = hashKey(key);
  const existing = cache.get(hash);
  if (existing && Date.now() - existing.updatedAt < staleTime) {
    return existing.data as T;
  }
  if (existing?.inflight) {
    return existing.inflight as Promise<T>;
  }

  queueMicrotask(() => setStats((s) => ({ ...s, prefetches: s.prefetches + 1 })));
  const controller = new AbortController();
  const promise = fn({ signal: controller.signal }).then((data) => {
    cache.set(hash, { data, updatedAt: Date.now() });
    return data;
  });
  cache.set(hash, { data: existing?.data, updatedAt: existing?.updatedAt ?? 0, inflight: promise });
  return promise;
}

/** Invalidate all cached queries whose serialized key starts with `prefix` (or all if omitted). */
export function invalidateQueries(prefix?: QueryKey) {
  if (!prefix) {
    cache.clear();
  } else {
    const serialized = hashKey(prefix).slice(0, -1); // drop trailing `]`
    for (const k of cache.keys()) {
      if (k.startsWith(serialized)) cache.delete(k);
    }
  }
  setCacheVersion((v) => v + 1);
}

export function useQueryStats() {
  return stats;
}

/**
 * SolidJS 2 native query primitive built directly on async `createMemo`, `isPending`,
 * and `AbortSignal` cleanup — zero Provider boilerplate, built-in SWR cache.
 */
export function createQuery<T>(options: QueryOptions<T>) {
  const staleTime = options.staleTime ?? 30_000;

  const resource = createMemo(async () => {
    cacheVersion(); // subscribe to invalidations
    const key = options.key();
    if (!key) return undefined as T;

    const hash = hashKey(key);
    const existing = cache.get(hash);
    if (existing && !existing.inflight && Date.now() - existing.updatedAt < staleTime) {
      queueMicrotask(() => setStats((s) => ({ ...s, hits: s.hits + 1 })));
      return existing.data as T;
    }

    if (existing?.inflight) {
      queueMicrotask(() => setStats((s) => ({ ...s, hits: s.hits + 1 })));
      return (await existing.inflight) as T;
    }

    queueMicrotask(() => setStats((s) => ({ ...s, misses: s.misses + 1 })));
    const controller = new AbortController();
    onCleanup(() => controller.abort());

    const promise = options.fn({ signal: controller.signal });
    cache.set(hash, { data: existing?.data, updatedAt: existing?.updatedAt ?? 0, inflight: promise });
    try {
      const data = await promise;
      cache.set(hash, { data, updatedAt: Date.now() });
      return data;
    } catch (err) {
      if (existing?.data !== undefined) {
        cache.set(hash, { data: existing.data, updatedAt: existing.updatedAt });
      } else {
        cache.delete(hash);
      }
      throw err;
    }
  });

  return {
    data: resource,
    pending: () => isPending(resource),
    invalidate: () => {
      const k = options.key();
      if (k) invalidateQueries(k);
    },
  };
}
