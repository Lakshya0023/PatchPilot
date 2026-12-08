/**
 * Sliding-window in-memory rate limiter for API route protection.
 * Note: Suitable for single-node/dev deployments; distributed serverless
 * production deployments should pair this with Redis/Upstash or edge WAF rules.
 */

interface RateLimitBucket {
  timestamps: number[];
}

const globalStore = globalThis as typeof globalThis & {
  __patchPilotRateLimitStore?: Map<string, RateLimitBucket>;
};

const store =
  globalStore.__patchPilotRateLimitStore ??
  (globalStore.__patchPilotRateLimitStore = new Map<string, RateLimitBucket>());

export interface RateLimitConfig {
  limit: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  config: RateLimitConfig,
  now = Date.now()
): RateLimitResult {
  const windowStart = now - config.windowMs;
  const bucket = store.get(key) ?? { timestamps: [] };

  // Prune timestamps outside the active window
  bucket.timestamps = bucket.timestamps.filter((ts) => ts > windowStart);

  if (bucket.timestamps.length >= config.limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const resetAt = oldest + config.windowMs;
    const retryAfterSeconds = Math.max(1, Math.ceil((resetAt - now) / 1000));
    store.set(key, bucket);
    return {
      allowed: false,
      limit: config.limit,
      remaining: 0,
      resetAt,
      retryAfterSeconds,
    };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);

  // Opportunistic cleanup to keep memory bounded
  if (store.size > 5000) {
    for (const [k, b] of store.entries()) {
      if (b.timestamps.every((ts) => ts <= windowStart)) {
        store.delete(k);
      }
    }
  }

  return {
    allowed: true,
    limit: config.limit,
    remaining: Math.max(0, config.limit - bucket.timestamps.length),
    resetAt: now + config.windowMs,
    retryAfterSeconds: 0,
  };
}

export function getRateLimitHeaders(result: RateLimitResult): Record<string, string> {
  const headers: Record<string, string> = {
    "X-RateLimit-Limit": String(result.limit),
    "X-RateLimit-Remaining": String(result.remaining),
    "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
  };
  if (!result.allowed) {
    headers["Retry-After"] = String(result.retryAfterSeconds);
  }
  return headers;
}

export function resetRateLimitStore(): void {
  store.clear();
}
