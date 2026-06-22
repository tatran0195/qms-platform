// Audit log routes — read-only access to audit trail
import { Hono } from 'hono';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';
import { getDb } from '../infrastructure/database/db.js';
import { AuditRepository } from '../modules/audit/audit.repository.js';

export const auditLogRoutes = new Hono();

// All audit log routes require audit_log:read
auditLogRoutes.use('*', rbacMiddleware({ resource: 'audit_log', action: 'read' }));

// GET /api/v1/audit-log
auditLogRoutes.get('/', async (ctx) => {
  const db = getDb();
  const repo = new AuditRepository(db);

  const result = await repo.findAll({
    entityType: ctx.req.query('entityType'),
    entityId: ctx.req.query('entityId'),
    userId: ctx.req.query('userId'),
    action: ctx.req.query('action'),
    page: Number(ctx.req.query('page') || 1),
    pageSize: Number(ctx.req.query('pageSize') || 20),
  });

  return ctx.json({ success: true, ...result });
});

// GET /api/v1/audit-log/entity/:entityType/:entityId
auditLogRoutes.get('/entity/:entityType/:entityId', async (ctx) => {
  const db = getDb();
  const repo = new AuditRepository(db);

  const data = await repo.findByEntity(
    ctx.req.param('entityType'),
    ctx.req.param('entityId'),
  );

  return ctx.json({ success: true, data });
});

// GET /api/v1/audit-log/user/:userId
auditLogRoutes.get('/user/:userId', async (ctx) => {
  const db = getDb();
  const repo = new AuditRepository(db);

  const data = await repo.findByUser(ctx.req.param('userId'));
  return ctx.json({ success: true, data });
});
