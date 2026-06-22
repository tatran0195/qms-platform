// Hono App — main application configuration with middleware pipeline
import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { secureHeaders } from 'hono/secure-headers';
import { csrfMiddleware } from 'csrf-csrf';

import { errorMiddleware } from './shared/middleware/error.middleware.js';
import { authMiddleware, optionalAuthMiddleware } from './shared/middleware/auth.middleware.js';
import { tenantMiddleware } from './shared/middleware/tenant.middleware.js';
import { rbacMiddleware } from './shared/middleware/rbac.middleware.js';
import { auditMiddleware } from './shared/middleware/audit.middleware.js';
import { rateLimiters, rateLimit } from './shared/middleware/rate-limit.middleware.js';
import { securityHeaders, bodySizeLimit, requestValidation } from './shared/middleware/security.middleware.js';
import { localeMiddleware } from './infrastructure/i18n/locale.middleware.js';
import { requestIdMiddleware } from './shared/middleware/request-id.middleware.js';

import { authRoutes } from './routes/auth.routes.js';
import { userRoutes } from './routes/users.routes.js';
import { documentRoutes } from './routes/documents.routes.js';
import { auditLogRoutes } from './routes/audit-log.routes.js';
import { projectRoutes } from './routes/projects.routes.js';
import { taskRoutes } from './routes/tasks.routes.js';
import { qualityRoutes } from './routes/quality.routes.js';
import { trainingRoutes } from './routes/training.routes.js';
import { knowledgeRoutes } from './routes/knowledge.routes.js';
import { workflowRoutes } from './routes/workflows.routes.js';
import { notificationRoutes } from './routes/notifications.routes.js';
import { healthRoutes } from './routes/health.routes.js';
import { fileRoutes } from './routes/files.routes.js';

import { getConfig } from './config/index.js';
import { translateErrorCode } from './infrastructure/i18n/index.js';
import { DEFAULT_LOCALE, type SupportedLocale } from '@qms/i18n';
import { initI18n } from './infrastructure/i18n/index.js';

const app = new Hono();

// ─── Global Middleware ────────────────────────────────────────────────

// 1. Error handler (first in = last out)
app.onError(errorMiddleware);

// 1.5. Request ID — unique ID per request for log correlation
app.use('*', requestIdMiddleware);

// 2. Logging
app.use('*', logger());

// 3. Locale detection (Accept-Language header → ctx.get('locale'))
app.use('*', localeMiddleware);

// 4. Security headers (from hono/secure-headers + our additions)
app.use('*', secureHeaders());
app.use('*', securityHeaders);

// 4. Request validation (URL length, malformed requests)
app.use('*', requestValidation);

// 5. Body size limit (10MB JSON, 50MB multipart)
app.use('*', bodySizeLimit());

// 6. CORS — strict origin, never wildcard
// Fixes: P0-1.4 + Hono CORS CVE (must not use wildcard + credentials)
const config = getConfig();
app.use(
  '*',
  cors({
    origin: config.FRONTEND_URL, // NEVER '*' — enforced by env validation
    credentials: true, // Required for httpOnly cookie auth
    allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID', 'X-CSRF-Token'],
    exposeHeaders: ['Set-Cookie'],
    maxAge: 86400,
  }),
);

// 7. CSRF protection for mutating requests
const { doubleCsrfProtection } = csrfMiddleware({
  getSecret: () => config.CSRF_SECRET,
  cookieName: '__Host-csrf',
  cookieOptions: {
    sameSite: 'lax',
    path: '/',
    secure: config.NODE_ENV === 'production',
    httpOnly: true,
    signed: true,
  },
  size: 64,
  ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],
});

// ─── Public Routes ────────────────────────────────────────────────────

// Health check (no auth)
app.route('/health', healthRoutes);

// Auth routes (no tenant/CSRF check for login — CSRF set after login)
app.route('/api/v1/auth', authRoutes);

// ─── Authenticated Routes ────────────────────────────────────────────

// Auth middleware for all /api/v1/* routes
app.use('/api/v1/*', authMiddleware);

// Tenant middleware for all /api/v1/* routes (except auth)
app.use('/api/v1/*', tenantMiddleware);

// Audit context middleware
app.use('/api/v1/*', auditMiddleware);

// General API rate limiting (100 req/min per user)
app.use('/api/v1/*', rateLimiters.api);

// CSRF protection on all mutating API routes
app.use('/api/v1/*', doubleCsrfProtection);

// ─── Feature Routes ──────────────────────────────────────────────────

app.route('/api/v1/users', userRoutes);
app.route('/api/v1/documents', documentRoutes);
app.route('/api/v1/audit-log', auditLogRoutes);
app.route('/api/v1/projects', projectRoutes);
app.route('/api/v1/tasks', taskRoutes);
app.route('/api/v1/quality', qualityRoutes);
app.route('/api/v1/training', trainingRoutes);
app.route('/api/v1/kb', knowledgeRoutes);
app.route('/api/v1/workflows', workflowRoutes);
app.route('/api/v1/notifications', notificationRoutes);
app.route('/api/v1/files', fileRoutes);

// ─── 404 Handler ─────────────────────────────────────────────────────

app.notFound((ctx) => {
  const locale: SupportedLocale = (ctx.get as any)('locale') || DEFAULT_LOCALE;
  const requestId = ctx.get('requestId');
  const message = translateErrorCode('NOT_FOUND', locale, { resource: `Route ${ctx.req.path}` });
  return ctx.json(
    {
      success: false as const,
      error: { code: 'NOT_FOUND', message },
      ...(requestId ? { requestId } : {}),
    },
    404,
  );
});

export { app };
