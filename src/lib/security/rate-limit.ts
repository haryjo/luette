/**
 * In-memory sliding-window rate limiter.
 * Good enough for a single instance; use a shared store (Redis…) if you scale out.
 */

const buckets = new Map<string, number[]>();
let lastSweep = Date.now();

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  /** Seconds until a new request is allowed (0 when ok). */
  retryAfter: number;
}

export function rateLimit(key: string, max: number, windowSec: number): RateLimitResult {
  const now = Date.now();
  const windowMs = windowSec * 1000;
  sweep(now, windowMs);

  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= max) {
    buckets.set(key, hits);
    const retryAfter = Math.max(1, Math.ceil((hits[0] + windowMs - now) / 1000));
    return { ok: false, remaining: 0, retryAfter };
  }
  hits.push(now);
  buckets.set(key, hits);
  return { ok: true, remaining: max - hits.length, retryAfter: 0 };
}

/** Drops stale buckets once a minute so memory stays bounded. */
function sweep(now: number, windowMs: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [key, hits] of buckets) {
    if (hits.every((t) => now - t >= Math.max(windowMs, 15 * 60_000))) buckets.delete(key);
  }
}
