// Security Middleware Tests — body size limit, security headers, request validation
import { describe, it, expect, vi } from 'vitest';
import { bodySizeLimit, securityHeaders, requestValidation } from '../security.middleware.js';
import { AppError } from '../error.middleware.js';

function createMockContext(overrides: Record<string, any> = {}) {
  const responseHeaders: Record<string, string> = {};
  return {
    req: {
      header: (name: string) => overrides.headers?.[name] || null,
      method: overrides.method || 'GET',
      url: overrides.url || '/api/v1/test',
      path: overrides.path || '/api/v1/test',
    },
    header: vi.fn((name: string, value: string) => {
      responseHeaders[name] = value;
    }),
    get: vi.fn(),
    set: vi.fn(),
  } as any;
}

function createMockNext() {
  return vi.fn(async () => {});
}

describe('bodySizeLimit', () => {
  it('allows requests within the size limit', async () => {
    const middleware = bodySizeLimit();
    const ctx = createMockContext({
      headers: { 'content-length': '1000', 'content-type': 'application/json' },
    });
    const next = createMockNext();

    await middleware(ctx, next);
    expect(next).toHaveBeenCalled();
  });

  it('rejects JSON requests exceeding 10MB limit', async () => {
    const middleware = bodySizeLimit();
    const ctx = createMockContext({
      headers: { 'content-length': String(11 * 1024 * 1024), 'content-type': 'application/json' },
    });
    const next = createMockNext();

    await expect(middleware(ctx, next)).rejects.toThrow('too large');
    await expect(middleware(ctx, next)).rejects.toBeInstanceOf(AppError);
  });

  it('allows multipart requests up to 50MB', async () => {
    const middleware = bodySizeLimit();
    const ctx = createMockContext({
      headers: { 'content-length': String(40 * 1024 * 1024), 'content-type': 'multipart/form-data' },
    });
    const next = createMockNext();

    await middleware(ctx, next);
    expect(next).toHaveBeenCalled();
  });

  it('rejects multipart requests exceeding 50MB', async () => {
    const middleware = bodySizeLimit();
    const ctx = createMockContext({
      headers: { 'content-length': String(51 * 1024 * 1024), 'content-type': 'multipart/form-data' },
    });
    const next = createMockNext();

    await expect(middleware(ctx, next)).rejects.toThrow('too large');
  });

  it('allows requests without content-length header', async () => {
    const middleware = bodySizeLimit();
    const ctx = createMockContext({ headers: {} });
    const next = createMockNext();

    await middleware(ctx, next);
    expect(next).toHaveBeenCalled();
  });
});

describe('securityHeaders', () => {
  it('sets X-Content-Type-Options header', async () => {
    const ctx = createMockContext();
    const next = createMockNext();

    await securityHeaders(ctx, next);

    expect(ctx.header).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff');
  });

  it('sets X-Frame-Options to DENY', async () => {
    const ctx = createMockContext();
    const next = createMockNext();

    await securityHeaders(ctx, next);

    expect(ctx.header).toHaveBeenCalledWith('X-Frame-Options', 'DENY');
  });

  it('sets Cache-Control for API paths', async () => {
    const ctx = createMockContext({ path: '/api/v1/documents' });
    const next = createMockNext();

    await securityHeaders(ctx, next);

    expect(ctx.header).toHaveBeenCalledWith('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  });
});

describe('requestValidation', () => {
  it('allows normal requests', async () => {
    const ctx = createMockContext({ url: '/api/v1/documents' });
    const next = createMockNext();

    await requestValidation(ctx, next);
    expect(next).toHaveBeenCalled();
  });

  it('rejects excessively long URLs', async () => {
    const longUrl = '/api/v1/test?' + 'a'.repeat(10000);
    const ctx = createMockContext({ url: longUrl });
    const next = createMockNext();

    await expect(requestValidation(ctx, next)).rejects.toThrow('URL too long');
    await expect(requestValidation(ctx, next)).rejects.toBeInstanceOf(AppError);
  });
});
