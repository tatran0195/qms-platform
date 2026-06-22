// Error handling middleware — first in the middleware stack
// Returns localized error messages based on Accept-Language / ?lang= query
import type { Context, Next } from 'hono';
import { translateErrorCode } from '../../infrastructure/i18n/index.js';
import { DEFAULT_LOCALE, type SupportedLocale } from '@qms/i18n';

export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500,
    public code: string = 'INTERNAL_001',
    public details?: Record<string, string[]>,
    /** i18n interpolation params, e.g. { resource: 'Document' } */
    public i18nParams?: Record<string, string>,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class ConcurrencyError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONCURRENCY_001');
    this.name = 'ConcurrencyError';
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = 'Insufficient permissions') {
    super(message, 403, 'AUTH_002');
    this.name = 'ForbiddenError';
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string) {
    super(`${resource} not found`, 404, 'NOT_FOUND', undefined, { resource });
    this.name = 'NotFoundError';
  }
}

export class ValidationError extends AppError {
  constructor(details: Record<string, string[]>) {
    super('Validation error', 422, 'VALIDATION_001', details);
    this.name = 'ValidationError';
  }
}

export const errorMiddleware = async (err: Error, ctx: Context, next: Next) => {
  // Get locale from context (set by localeMiddleware) or fallback
  let locale: SupportedLocale = DEFAULT_LOCALE;
  try {
    locale = (ctx.get as any)('locale') || DEFAULT_LOCALE;
  } catch {
    // ctx.get may not be available in test environments
  }

  if (err instanceof AppError) {
    // Translate the error code to a localized message
    const localizedMessage = translateErrorCode(
      err.code,
      locale,
      err.i18nParams,
    );

    return ctx.json(
      {
        success: false as const,
        error: {
          code: err.code,
          message: localizedMessage,
          // Include original English message as reference
          ...(err.details ? { details: err.details } : {}),
        },
      },
      err.statusCode,
    );
  }

  // Unexpected errors — log full detail, return generic message
  console.error('[UNHANDLED ERROR]', err);

  const genericMessage = translateErrorCode('generic', locale);

  return ctx.json(
    {
      success: false as const,
      error: {
        code: 'INTERNAL_001',
        message: genericMessage,
      },
    },
    500,
  );
};
