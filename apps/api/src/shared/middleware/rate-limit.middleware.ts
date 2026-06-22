// Rate limiting middleware — in-memory sliding window with Redis upgrade path
// For production, inject a Redis client via setRateLimitRedis() to use
// atomic Redis INCR+EXPIRE for distributed rate limiting across API instances.
// In dev/test mode, uses an in-memory Map with periodic cleanup.
import type { Context, Next } from 'hono';
import { AppError } from './error.middleware.js';

// Rate limit error code for i18n
const RATE_LIMIT_CODE = 'RATE_LIMIT_001';

interface RateLimitConfig {
  /** Time window in seconds */
  windowMs: number;
  /** Max requests per window */
  max: number;
  /** Key prefix for storage */
  keyPrefix: string;
  /** Custom key generator (default: userId or IP) */
  keyGenerator?: (ctx: Context) => string;
}

interface InMemoryStore {
  count: number;
  resetAt: number;
}

// In-memory fallback store
const memoryStore = new Map<string, InMemoryStore>();

// Periodic cleanup of expired entries (every 60 seconds)
setInterval(() => {
  const now = Math.floor(Date.now() / 1000);
  for (const [key, entry] of memoryStore) {
    if (entry.resetAt <= now) {
      memoryStore.delete(key);
    }
  }
}, 60_000).unref?.();

// Optional Redis client (set via setRateLimitRedis)
let _redis: any = null;

/**
 * Inject a Redis client for distributed rate limiting.
 * Call this once during server startup after Redis connection is established.
 */
export function setRateLimitRedis(redisClient: any) {
  _redis = redisClient;
}

/**
 * Create a rate limiting middleware.
 * 
 * Usage:
 *   app.use('/api/v1/auth/login', rateLimit({ windowMs: 900, max: 5, keyPrefix: 'auth:login' }));
 */
export function rateLimit(config: RateLimitConfig) {
  const {
    windowMs,
    max,
    keyPrefix,
    keyGenerator = defaultKeyGenerator,
  } = config;

  return async (ctx: Context, next: Next) => {
    const key = `${keyPrefix}:${keyGenerator(ctx)}`;
    const now = Math.floor(Date.now() / 1000);

    // Try Redis first if available
    if (_redis) {
      try {
        const multi = _redis.multi();
        multi.incr(key);
        multi.expire(key, windowMs);
        const results = await multi.exec();

        const count = (results?.[0]?.[1] as number) ?? 1;
        const ttl = await _redis.ttl(key);
        const resetAt = ttl > 0 ? now + ttl : now + windowMs;
        const remaining = Math.max(0, max - count);

        if (count > max) {
          setRateLimitHeaders(ctx, max, 0, resetAt);
          throw new AppError(
            'Too many requests. Please try again later.',
            429,
            RATE_LIMIT_CODE,
          );
        }

        setRateLimitHeaders(ctx, max, remaining, resetAt);
        await next();
        return;
      } catch (err) {
        if (err instanceof AppError) throw err;
        // Redis error — fall through to in-memory
      }
    }

    // In-memory fallback
    const entry = memoryStore.get(key);
    let remaining: number;
    let resetAt: number;

    if (!entry || entry.resetAt <= now) {
      memoryStore.set(key, { count: 1, resetAt: now + windowMs });
      remaining = max - 1;
      resetAt = now + windowMs;
    } else {
      entry.count++;
      remaining = Math.max(0, max - entry.count);
      resetAt = entry.resetAt;

      if (entry.count > max) {
        setRateLimitHeaders(ctx, max, 0, resetAt);
        throw new AppError(
          'Too many requests. Please try again later.',
          429,
          RATE_LIMIT_CODE,
        );
      }
    }

    setRateLimitHeaders(ctx, max, remaining, resetAt);
    await next();
  };
}

/**
 * Pre-configured rate limiters for common use cases
 */
export const rateLimiters = {
  /** Auth endpoints: 5 requests per 15 minutes */
  auth: rateLimit({ windowMs: 900, max: 5, keyPrefix: 'rl:auth' }),

  /** File uploads: 20 requests per hour */
  fileUpload: rateLimit({ windowMs: 3600, max: 20, keyPrefix: 'rl:upload' }),

  /** General API: 100 requests per minute */
  api: rateLimit({ windowMs: 60, max: 100, keyPrefix: 'rl:api' }),

  /** Password reset: 3 requests per hour */
  passwordReset: rateLimit({ windowMs: 3600, max: 3, keyPrefix: 'rl:pwreset' }),
};

// ─── Helpers ─────────────────────────────────────────────────────────

function defaultKeyGenerator(ctx: Context): string {
  // Prefer authenticated user ID, fall back to IP
  const userId = ctx.get('userId') as string | undefined;
  if (userId) return userId;
  return ctx.req.header('x-forwarded-for') || ctx.req.header('x-real-ip') || 'unknown';
}

function setRateLimitHeaders(ctx: Context, limit: number, remaining: number, resetAt: number) {
  ctx.header('X-RateLimit-Limit', String(limit));
  ctx.header('X-RateLimit-Remaining', String(remaining));
  ctx.header('X-RateLimit-Reset', String(resetAt));
}
