// Project management routes
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { projectService } from '../modules/projects/projects.service.js';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';

export const projectRoutes = new Hono();

projectRoutes.use('*', rbacMiddleware({ resource: 'projects', action: 'read' }));

// GET /api/v1/projects
projectRoutes.get('/', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const status = ctx.req.query('status');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await projectService.list(tenantId, { status, page, pageSize });
  return ctx.json({ success: true, ...result });
});

// GET /api/v1/projects/:id
projectRoutes.get('/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const projectId = ctx.req.param('id');

  const project = await projectService.findById(tenantId, projectId);
  return ctx.json({ success: true, data: project });
});

// POST /api/v1/projects
projectRoutes.post(
  '/',
  rbacMiddleware({ resource: 'projects', action: 'create' }),
  zValidator(
    'json',
    z.object({
      projectTypeId: z.string().uuid().optional(),
      name: z.string().min(1).max(500),
      description: z.string().max(5000).optional(),
      customerName: z.string().max(255).optional(),
      customerProjectRef: z.string().max(100).optional(),
      priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
      projectManagerId: z.string().uuid().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      budget: z.number().optional(),
      currency: z.string().max(3).optional(),
      isHqProject: z.boolean().optional(),
      tags: z.array(z.string()).max(10).default([]),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const project = await projectService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: project }, 201);
  },
);

// PATCH /api/v1/projects/:id
projectRoutes.patch(
  '/:id',
  rbacMiddleware({ resource: 'projects', action: 'update' }),
  zValidator(
    'json',
    z.object({
      name: z.string().min(1).max(500).optional(),
      description: z.string().max(5000).optional(),
      status: z.enum(['planning', 'active', 'on_hold', 'completed', 'cancelled', 'closed']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
      projectManagerId: z.string().uuid().optional(),
      startDate: z.string().optional(),
      endDate: z.string().optional(),
      budget: z.number().optional(),
      customerName: z.string().max(255).optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const projectId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');
    const expectedVersion = Number(ctx.req.header('If-Match') || '0');

    const project = await projectService.update(
      tenantId, projectId, userId, input, expectedVersion, correlationId,
    );
    return ctx.json({ success: true, data: project });
  },
);

// POST /api/v1/projects/:id/members
projectRoutes.post(
  '/:id/members',
  rbacMiddleware({ resource: 'projects', action: 'update' }),
  zValidator(
    'json',
    z.object({
      userId: z.string().uuid(),
      role: z.string().min(1).max(50),
      allocationPct: z.number().min(0).max(100).optional(),
    }),
  ),
  async (ctx) => {
    const { userId: memberUserId, role, allocationPct } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const projectId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const member = await projectService.addMember(
      tenantId, projectId, userId, memberUserId, role, allocationPct || null, correlationId,
    );
    return ctx.json({ success: true, data: member }, 201);
  },
);

// DELETE /api/v1/projects/:id
projectRoutes.delete(
  '/:id',
  rbacMiddleware({ resource: 'projects', action: 'delete' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const projectId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    await projectService.delete(tenantId, projectId, userId, correlationId);
    return ctx.json({ success: true, data: { deleted: true } });
  },
);
