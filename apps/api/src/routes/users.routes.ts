// User management routes
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { iamService } from '../modules/iam/iam.service.js';
import { getDb } from '../infrastructure/database/db.js';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';

export const userRoutes = new Hono();

// All user routes require users:read permission
userRoutes.use('*', rbacMiddleware({ resource: 'users', action: 'read' }));

// GET /api/v1/users
userRoutes.get('/', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const users = await iamService.listUsers(tenantId, page, pageSize);

  return ctx.json({
    success: true,
    data: users,
    meta: { page, pageSize },
  });
});

// GET /api/v1/users/:id
userRoutes.get('/:id', async (ctx) => {
  const userId = ctx.req.param('id');
  const user = await iamService.getUser(userId);
  return ctx.json({ success: true, data: user });
});

// POST /api/v1/users
userRoutes.post(
  '/',
  rbacMiddleware({ resource: 'users', action: 'create' }),
  zValidator(
    'json',
    z.object({
      email: z.string().email(),
      username: z.string().min(3).max(100),
      password: z.string().min(8),
      displayName: z.string().optional(),
      department: z.string().optional(),
      jobTitle: z.string().optional(),
      roleId: z.string().uuid().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');
    const db = getDb();

    const user = await db.transaction().execute(async (trx) => {
      return iamService.createUser(trx, { ...input, tenantId }, userId, correlationId);
    });

    return ctx.json({ success: true, data: user }, 201);
  },
);
