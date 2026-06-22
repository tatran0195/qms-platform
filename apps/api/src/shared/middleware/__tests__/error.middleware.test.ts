// Error Middleware Tests — AppError hierarchy, HTTP status codes, error codes
import { describe, it, expect, beforeAll } from 'vitest';
import {
  AppError,
  ConcurrencyError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
  errorMiddleware,
} from '../error.middleware.js';
import type { Context, Next } from 'hono';
import { initI18n } from '../../../infrastructure/i18n/index.js';

function createMockContext(): { ctx: Context; json: ReturnType<typeof vi.fn> } {
  const json = vi.fn().mockReturnValue({ status: 200 });
  const get = vi.fn().mockReturnValue(undefined); // no locale set
  const ctx = {
    json,
    get,
    req: { path: '/test' },
  } as unknown as Context;
  return { ctx, json };
}

// Initialize i18n before tests
beforeAll(async () => {
  await initI18n();
});

describe('Error Classes', () => {
  it('AppError has correct defaults', () => {
    const err = new AppError('Something failed');
    expect(err.message).toBe('Something failed');
    expect(err.statusCode).toBe(500);
    expect(err.code).toBe('INTERNAL_001');
  });

  it('ConcurrencyError maps to 409', () => {
    const err = new ConcurrencyError('Version mismatch');
    expect(err.statusCode).toBe(409);
    expect(err.code).toBe('CONCURRENCY_001');
    expect(err.message).toBe('Version mismatch');
  });

  it('ForbiddenError maps to 403', () => {
    const err = new ForbiddenError();
    expect(err.statusCode).toBe(403);
    expect(err.code).toBe('AUTH_002');
  });

  it('ForbiddenError accepts custom message', () => {
    const err = new ForbiddenError('Need admin role');
    expect(err.message).toBe('Need admin role');
  });

  it('NotFoundError maps to 404', () => {
    const err = new NotFoundError('Document');
    expect(err.statusCode).toBe(404);
    expect(err.code).toBe('NOT_FOUND');
    // NotFoundError now stores the resource name in i18nParams
    expect(err.i18nParams).toEqual({ resource: 'Document' });
  });

  it('ValidationError maps to 422 with details', () => {
    const err = new ValidationError({ email: ['Invalid format'], name: ['Required'] });
    expect(err.statusCode).toBe(422);
    expect(err.code).toBe('VALIDATION_001');
    expect(err.details).toEqual({ email: ['Invalid format'], name: ['Required'] });
  });
});

describe('errorMiddleware', () => {
  it('handles AppError subclasses with correct status code', async () => {
    const { ctx, json } = createMockContext();
    const err = new NotFoundError('Project');

    await errorMiddleware(err, ctx, vi.fn() as unknown as Next);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'NOT_FOUND',
        }),
      }),
      404,
    );
  });

  it('handles ConcurrencyError with 409', async () => {
    const { ctx, json } = createMockContext();
    const err = new ConcurrencyError('Changed by another user');

    await errorMiddleware(err, ctx, vi.fn() as unknown as Next);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'CONCURRENCY_001',
        }),
      }),
      409,
    );
  });

  it('handles ValidationError with details', async () => {
    const { ctx, json } = createMockContext();
    const err = new ValidationError({ title: ['Too short'] });

    await errorMiddleware(err, ctx, vi.fn() as unknown as Next);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'VALIDATION_001',
          details: { title: ['Too short'] },
        }),
      }),
      422,
    );
  });

  it('handles unexpected errors with generic 500', async () => {
    const { ctx, json } = createMockContext();
    const consoleSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const err = new Error('Unexpected');

    await errorMiddleware(err, ctx, vi.fn() as unknown as Next);

    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: 'INTERNAL_001',
        }),
      }),
      500,
    );
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('returns localized error messages', async () => {
    const { ctx, json } = createMockContext();
    const err = new NotFoundError('Document');

    await errorMiddleware(err, ctx, vi.fn() as unknown as Next);

    // With en locale, the message should be localized
    const callArgs = json.mock.calls[0];
    expect(callArgs[0].error.message).toContain('Document');
    expect(callArgs[0].error.message).toContain('not found');
  });
});
