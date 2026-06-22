// Rate Limit Middleware Tests — in-memory sliding window, header setting, 429 response
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { rateLimit } from '../rate-limit.middleware.js';
import { AppError } from '../error.middleware.js';

// Mock Hono context
function createMockContext(ip = '127.0.0.1', userId?: string) {
  const headers: Record<string, string> = {
    'x-forwarded-for': ip,
  };
  const responseHeaders: Record<string, string> = {};

  return {
    req: {
      header: (name: string) => headers[name.toLowerCase()] || headers[name] || null,
      method: 'GET',
      url: '/api/v1/test',
    },
    header: vi.fn((name: string, value: string) => {
      responseHeaders[name] = value;
    }),
    get: (key: string) => (key === 'userId' ? userId : undefined),
    set: vi.fn(),
  } as any;
}

function createMockNext() {
  return vi.fn(async () => {});
}

describe('rateLimit', () => {
  it('allows requests under the limit', async () => {
    const middleware = rateLimit({ windowMs: 60, max: 5, keyPrefix: 'test:allow' });
    const ctx = createMockContext('10.0.0.1');
    const next = createMockNext();

    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });

  it('sets X-RateLimit headers on allowed requests', async () => {
    const middleware = rateLimit({ windowMs: 60, max: 10, keyPrefix: 'test:headers' });
    const ctx = createMockContext('10.0.0.2');
    const next = createMockNext();

    await middleware(ctx, next);

    expect(ctx.header).toHaveBeenCalledWith('X-RateLimit-Limit', '10');
    expect(ctx.header).toHaveBeenCalledWith('X-RateLimit-Remaining', '9');
  });

  it('blocks requests exceeding the limit with 429', async () => {
    const middleware = rateLimit({ windowMs: 60, max: 2, keyPrefix: 'test:block' });
    const next = createMockNext();

    // First two requests should pass
    await middleware(createMockContext('10.0.0.3'), next);
    await middleware(createMockContext('10.0.0.3'), next);

    // Third request should be blocked
    const ctx = createMockContext('10.0.0.3');
    await expect(middleware(ctx, next)).rejects.toThrow('Too many requests');
    await expect(middleware(ctx, next)).rejects.toBeInstanceOf(AppError);

    try {
      await middleware(createMockContext('10.0.0.3'), next);
    } catch (err: any) {
      expect(err.statusCode).toBe(429);
      expect(err.code).toBe('RATE_LIMIT_001');
    }
  });

  it('uses userId as key when available', async () => {
    const middleware = rateLimit({ windowMs: 60, max: 5, keyPrefix: 'test:userid' });
    const ctx = createMockContext('10.0.0.4', 'user-123');
    const next = createMockNext();

    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
    // Different user should have separate counter
    const ctx2 = createMockContext('10.0.0.4', 'user-456');
    await middleware(ctx2, next);
    expect(next).toHaveBeenCalledTimes(2);
  });

  it('different IPs have separate counters', async () => {
    const middleware = rateLimit({ windowMs: 600, max: 1, keyPrefix: 'test:sep:unique:123' });
    const next = createMockNext();

    // First IP
    await middleware(createMockContext('10.0.0.100'), next);
    expect(next).toHaveBeenCalledTimes(1);

    // Different IP — should still be allowed (separate counter)
    await middleware(createMockContext('10.0.0.101'), next);
    expect(next).toHaveBeenCalledTimes(2);
  });
});
