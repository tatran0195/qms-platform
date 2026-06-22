// Authentication middleware — validates JWT from httpOnly cookie or Authorization header
// Fixes: P0-1.5 (JWT no longer in localStorage — read from cookie)
// Fixes: JWT signature verification (was only decoding base64, not checking HMAC)
// Fixes: Hono JWT CVE — rejects non-numeric exp/iat claims
import type { Context, Next } from 'hono';
import { getCookie } from 'hono/cookie';
import type { JwtPayload } from '@qms/shared-types';
import { AppError } from './error.middleware.js';
import { getConfig } from '../../config/index.js';
import crypto from 'crypto';

/**
 * Verify JWT signature using HMAC-SHA256.
 * Returns the decoded payload if valid, throws otherwise.
 */
function verifyJwt(token: string, secret: string): JwtPayload {
  const parts = token.split('.');
  if (parts.length !== 3) throw new AppError('Invalid token format', 401, 'AUTH_001');

  const [headerB64, payloadB64, signatureB64] = parts;

  // Verify signature — this was the critical gap: we decoded without checking
  const expectedSig = crypto
    .createHmac('sha256', secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest('base64url');

  // Constant-time comparison to prevent timing attacks
  if (signatureB64.length !== expectedSig.length ||
      !crypto.timingSafeEqual(
        Buffer.from(signatureB64),
        Buffer.from(expectedSig),
      )) {
    throw new AppError('Invalid token signature', 401, 'AUTH_001');
  }

  let payload: any;
  try {
    payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    throw new AppError('Invalid token payload', 401, 'AUTH_001');
  }

  // CVE FIX: Reject non-numeric exp/iat — Hono <4.12.x would silently skip these
  if (payload.exp !== undefined && typeof payload.exp !== 'number') {
    throw new AppError('Token has invalid expiry claim', 401, 'AUTH_001');
  }
  if (payload.iat !== undefined && typeof payload.iat !== 'number') {
    throw new AppError('Token has invalid issued-at claim', 401, 'AUTH_001');
  }

  // Check expiry
  if (payload.exp && Date.now() >= payload.exp * 1000) {
    throw new AppError('Token expired', 401, 'AUTH_001');
  }

  return payload as JwtPayload;
}

export const authMiddleware = async (ctx: Context, next: Next) => {
  // Try httpOnly cookie first (preferred), fall back to Authorization header
  const cookieToken = getCookie(ctx, 'access_token');
  const headerToken = ctx.req.header('Authorization')?.replace('Bearer ', '');
  const token = cookieToken || headerToken;

  if (!token) {
    throw new AppError('Authentication required', 401, 'AUTH_001');
  }

  try {
    const config = getConfig();
    const payload = verifyJwt(token, config.JWT_SECRET);
    ctx.set('user', payload);
    ctx.set('userId', payload.sub);
    ctx.set('tenantSlug', payload.tenant);
    ctx.set('userRoles', payload.roles);
    ctx.set('userPermissions', payload.permissions);
  } catch (err) {
    if (err instanceof AppError) throw err;
    throw new AppError('Invalid or expired token', 401, 'AUTH_001');
  }

  await next();
};

// Optional auth — doesn't throw if no token, but sets user if present
export const optionalAuthMiddleware = async (ctx: Context, next: Next) => {
  const cookieToken = getCookie(ctx, 'access_token');
  const headerToken = ctx.req.header('Authorization')?.replace('Bearer ', '');
  const token = cookieToken || headerToken;

  if (token) {
    try {
      const config = getConfig();
      const payload = verifyJwt(token, config.JWT_SECRET);
      ctx.set('user', payload);
      ctx.set('userId', payload.sub);
      ctx.set('tenantSlug', payload.tenant);
      ctx.set('userRoles', payload.roles);
      ctx.set('userPermissions', payload.permissions);
    } catch {
      // Silently ignore — user is not authenticated
    }
  }

  await next();
};
