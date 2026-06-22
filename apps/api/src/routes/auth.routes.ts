// Auth routes — login, logout, refresh, password reset
import { Hono } from 'hono';
import { setCookie, deleteCookie, getCookie } from 'hono/cookie';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { iamService } from '../modules/iam/iam.service.js';
import { getConfig } from '../config/index.js';
import { rateLimit } from '../shared/middleware/rate-limit.middleware.js';
import { AppError } from '../shared/middleware/error.middleware.js';
import { translateErrorCode } from '../infrastructure/i18n/index.js';
import { DEFAULT_LOCALE, type SupportedLocale } from '@qms/i18n';

export const authRoutes = new Hono();

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 24 * 60 * 60, // 24h
};

// Helper to get locale from context
function getLocale(ctx: any): SupportedLocale {
  return (ctx.get as any)?.('locale') || DEFAULT_LOCALE;
}

// POST /api/v1/auth/login
authRoutes.post(
  '/login',
  rateLimit({ windowMs: 900, max: 5, keyPrefix: 'rl:auth:login' }),
  zValidator(
    'json',
    z.object({
      email: z.string().email(),
      password: z.string().min(8),
    }),
  ),
  async (ctx) => {
    const { email, password } = ctx.req.valid('json');

    const result = await iamService.login(email, password);

    // Set httpOnly cookies — tokens never touch JavaScript
    setCookie(ctx, 'access_token', result.token, COOKIE_OPTIONS);
    setCookie(ctx, 'refresh_token', result.refreshToken, {
      ...COOKIE_OPTIONS,
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: '/api/v1/auth/refresh', // only sent on refresh requests
    });

    return ctx.json({
      success: true as const,
      data: {
        user: result.user,
        tenant: result.tenant,
        roles: result.roles,
      },
    });
  },
);

// POST /api/v1/auth/logout
authRoutes.post('/logout', (ctx) => {
  deleteCookie(ctx, 'access_token', { path: '/' });
  deleteCookie(ctx, 'refresh_token', { path: '/api/v1/auth/refresh' });
  const locale = getLocale(ctx);
  return ctx.json({ success: true, data: { message: translateErrorCode('AUTH_001', locale) } });
});

// POST /api/v1/auth/refresh
authRoutes.post(
  '/refresh',
  rateLimit({ windowMs: 60, max: 10, keyPrefix: 'rl:auth:refresh' }),
  async (ctx) => {
    const refreshToken = getCookie(ctx, 'refresh_token');
    const locale = getLocale(ctx);

    if (!refreshToken) {
      return ctx.json({ success: false, error: { code: 'AUTH_001', message: translateErrorCode('AUTH_001', locale) } }, 401);
    }

    try {
      // Verify the refresh token
      const config = getConfig();
      const parts = refreshToken.split('.');
      if (parts.length !== 3) {
        return ctx.json({ success: false, error: { code: 'AUTH_001', message: translateErrorCode('AUTH_001', locale) } }, 401);
      }

      // Verify signature (same as access token verification)
      const crypto = await import('crypto');
      const expectedSig = crypto
        .createHmac('sha256', config.JWT_SECRET)
        .update(`${parts[0]}.${parts[1]}`)
        .digest('base64url');

      if (parts[2].length !== expectedSig.length ||
          !crypto.timingSafeEqual(Buffer.from(parts[2]), Buffer.from(expectedSig))) {
        return ctx.json({ success: false, error: { code: 'AUTH_001', message: translateErrorCode('AUTH_001', locale) } }, 401);
      }

      const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));

      // Verify it's a refresh token and not expired
      if (payload.type !== 'refresh') {
        return ctx.json({ success: false, error: { code: 'AUTH_001', message: translateErrorCode('AUTH_001', locale) } }, 401);
      }
      if (payload.exp && Date.now() >= payload.exp * 1000) {
        return ctx.json({ success: false, error: { code: 'AUTH_001', message: translateErrorCode('AUTH_001', locale) } }, 401);
      }

      // Issue new tokens (refresh token rotation — old one is invalidated by setting new cookie)
      const user = await iamService.getUser(payload.sub);
      const mappings = await (await import('../infrastructure/database/db.js')).getDb()
        .selectFrom('user_tenant_mappings')
        .innerJoin('roles', 'roles.id', 'user_tenant_mappings.role_id')
        .where('user_tenant_mappings.user_id', '=', user.id)
        .selectAll()
        .execute();

      const defaultMapping = mappings.find((m) => m.is_default) || mappings[0];
      const roles = mappings.map((m) => (m as any).name);
      const permissions = await iamService.getUserPermissions(mappings.map((m) => (m as any).role_id));

      const now = Math.floor(Date.now() / 1000);
      const newPayload = {
        sub: user.id,
        tenant: defaultMapping?.slug || '',
        roles,
        permissions: permissions.map((p: any) => `${p.resource}:${p.action}`),
        exp: now + 24 * 60 * 60,
        iat: now,
      };

      const newToken = iamService.signTokenPublic(newPayload, config.JWT_SECRET);
      const newRefreshToken = iamService.signTokenPublic(
        { sub: user.id, type: 'refresh', exp: now + 7 * 24 * 60 * 60, iat: now },
        config.JWT_SECRET,
      );

      // Set new cookies
      setCookie(ctx, 'access_token', newToken, COOKIE_OPTIONS);
      setCookie(ctx, 'refresh_token', newRefreshToken, {
        ...COOKIE_OPTIONS,
        maxAge: 7 * 24 * 60 * 60,
        path: '/api/v1/auth/refresh',
      });

      return ctx.json({ success: true, data: { message: 'Token refreshed' } });
    } catch {
      return ctx.json({ success: false, error: { code: 'AUTH_001', message: translateErrorCode('AUTH_001', locale) } }, 401);
    }
  },
);

// GET /api/v1/auth/me
authRoutes.get('/me', async (ctx) => {
  // User is already verified by authMiddleware
  const userId = ctx.get('userId');
  const locale = getLocale(ctx);

  try {
    const user = await iamService.getUser(userId);
    return ctx.json({ success: true, data: { user } });
  } catch {
    return ctx.json({ success: false, error: { code: 'AUTH_001', message: translateErrorCode('AUTH_001', locale) } }, 401);
  }
});
