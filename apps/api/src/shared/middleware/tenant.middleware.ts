// Tenant middleware — sets RLS context for multi-tenancy
// Fixes: P1-2.8 (set_config uses is_local=true for transaction scope)
// Uses read replica for tenant lookups (read-only query)
import type { Context, Next } from 'hono';
import { getDb, getReadDb } from '../../infrastructure/database/db.js';
import { AppError } from './error.middleware.js';

export const tenantMiddleware = async (ctx: Context, next: Next) => {
  const tenantSlug = ctx.req.header('X-Tenant-ID') || ctx.get('tenantSlug');

  if (!tenantSlug) {
    throw new AppError('Tenant not specified', 400, 'TENANT_001');
  }

  // Use read replica for tenant lookup (read-only query)
  const readDb = getReadDb();

  const tenant = await readDb
    .selectFrom('tenants')
    .where('slug', '=', tenantSlug)
    .selectAll()
    .executeTakeFirst();

  if (!tenant) {
    throw new AppError('Tenant not found', 404, 'TENANT_001');
  }

  if (tenant.status !== 'active') {
    throw new AppError('Tenant is not active', 403, 'TENANT_001');
  }

  // Set RLS context on the PRIMARY connection — transaction-scoped (true = is_local)
  // This prevents tenant leakage across connection pool reuse
  const db = getDb();
  await db.rawExecute(
    `SELECT set_config('app.current_tenant_id', $1, true)`,
    [tenant.id],
  );

  ctx.set('tenant', tenant);
  ctx.set('tenantId', tenant.id);

  await next();
};
