/**
 * Fixed-window counters kept in memory. Enough for the single-process API (bun server.ts);
 * a restart clears them. Expired buckets are swept periodically so the maps never grow
 * without bound (QA-051).
 */
type Bucket = { count: number; resetAt: number };

const SWEEP_INTERVAL_MS = 5 * 60 * 1000;
const allStores = new Set<Map<string, Bucket>>();

export type FixedWindowLimiter = {
  /** Seconds until the window resets when the key is at/over the limit, otherwise null. */
  retryAfter(key: string): number | null;
  /** Count one event for the key. */
  hit(key: string): void;
  /** Forget the key (e.g. after a successful login). */
  clear(key: string): void;
};

export function createFixedWindowLimiter(max: number, windowMs: number): FixedWindowLimiter {
  const buckets = new Map<string, Bucket>();
  allStores.add(buckets);

  return {
    retryAfter(key) {
      const bucket = buckets.get(key);
      if (!bucket) return null;
      const now = Date.now();
      if (bucket.resetAt <= now) {
        buckets.delete(key);
        return null;
      }
      return bucket.count >= max ? Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)) : null;
    },
    hit(key) {
      const now = Date.now();
      const bucket = buckets.get(key);
      if (!bucket || bucket.resetAt <= now) {
        buckets.set(key, { count: 1, resetAt: now + windowMs });
        return;
      }
      bucket.count += 1;
    },
    clear(key) {
      buckets.delete(key);
    },
  };
}

/** Removes expired buckets from every limiter. Exported for tests/diagnostics. */
export function sweepExpiredBuckets(now = Date.now()): number {
  let removed = 0;
  for (const buckets of allStores) {
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) {
        buckets.delete(key);
        removed++;
      }
    }
  }
  return removed;
}

// unref: the sweep must never keep the process alive on shutdown.
setInterval(() => sweepExpiredBuckets(), SWEEP_INTERVAL_MS).unref();
