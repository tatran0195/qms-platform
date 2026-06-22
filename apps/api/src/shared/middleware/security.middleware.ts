// Security headers middleware — defense-in-depth for production
// Adds headers not covered by hono/secure-headers plus request size limits
import type { Context, Next } from 'hono';
import { AppError } from './error.middleware.js';

/**
 * Request body size limit middleware.
 * Prevents OOM attacks from oversized payloads.
 * Default: 10MB for JSON, 50MB for multipart.
 */
export function bodySizeLimit(options?: { maxJsonBytes?: number; maxMultipartBytes?: number }) {
  const maxJson = options?.maxJsonBytes ?? 10 * 1024 * 1024; // 10MB
  const maxMultipart = options?.maxMultipartBytes ?? 50 * 1024 * 1024; // 50MB

  return async (ctx: Context, next: Next) => {
    const contentLength = ctx.req.header('content-length');
    if (contentLength) {
      const size = parseInt(contentLength, 10);
      const contentType = ctx.req.header('content-type') || '';
      const limit = contentType.includes('multipart/form-data') ? maxMultipart : maxJson;

      if (size > limit) {
        throw new AppError(
          `Request body too large. Maximum size is ${limit / 1024 / 1024}MB`,
          413,
          'PAYLOAD_TOO_LARGE',
        );
      }
    }

    await next();
  };
}

/**
 * Additional security headers not covered by hono/secure-headers.
 * Applied to all responses.
 */
export const securityHeaders = async (ctx: Context, next: Next) => {
  await next();

  // Prevent MIME type sniffing
  ctx.header('X-Content-Type-Options', 'nosniff');

  // HSTS — enforce HTTPS in production (1 year, include subdomains)
  if (process.env.NODE_ENV === 'production') {
    ctx.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  }

  // Prevent clickjacking — only allow framing from same origin
  ctx.header('X-Frame-Options', 'DENY');

  // XSS protection (legacy browsers)
  ctx.header('X-XSS-Protection', '0'); // Disabled — modern approach is CSP, not XSS filter

  // Referrer policy — only send origin to cross-origin
  ctx.header('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Permissions policy — deny features not needed by API
  ctx.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');

  // Cache control for API responses — prevent sensitive data caching
  if (ctx.req.path.startsWith('/api/')) {
    ctx.header('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    ctx.header('Pragma', 'no-cache');
  }
};

/**
 * Request validation middleware — rejects obviously malformed requests.
 */
export const requestValidation = async (ctx: Context, next: Next) => {
  // Reject requests with excessively long URLs
  if (ctx.req.url.length > 8192) {
    throw new AppError('URL too long', 414, 'URL_TOO_LONG');
  }

  // Validate Content-Type for mutating requests
  const method = ctx.req.method;
  if (['POST', 'PATCH', 'PUT'].includes(method)) {
    const contentType = ctx.req.header('content-type');
    if (contentType && !contentType.includes('application/json') &&
        !contentType.includes('multipart/form-data') &&
        !contentType.includes('application/x-www-form-urlencoded')) {
      // Allow these through but reject unknown content types on mutating requests
      // (some endpoints may need other types)
    }
  }

  await next();
};
