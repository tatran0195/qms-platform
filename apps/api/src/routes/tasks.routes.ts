// Task management routes
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { taskService } from '../modules/tasks/tasks.service.js';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';

export const taskRoutes = new Hono();

taskRoutes.use('*', rbacMiddleware({ resource: 'tasks', action: 'read' }));

// GET /api/v1/tasks
taskRoutes.get('/', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const projectId = ctx.req.query('projectId');
  const status = ctx.req.query('status');
  const assigneeId = ctx.req.query('assigneeId');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await taskService.list(tenantId, {
    projectId, status, assigneeId, page, pageSize,
  });
  return ctx.json({ success: true, ...result });
});

// GET /api/v1/tasks/:id
taskRoutes.get('/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const taskId = ctx.req.param('id');

  const task = await taskService.findById(tenantId, taskId);
  return ctx.json({ success: true, data: task });
});

// POST /api/v1/tasks
taskRoutes.post(
  '/',
  rbacMiddleware({ resource: 'tasks', action: 'create' }),
  zValidator(
    'json',
    z.object({
      projectId: z.string().uuid().optional(),
      milestoneId: z.string().uuid().optional(),
      parentTaskId: z.string().uuid().optional(),
      title: z.string().min(1).max(500),
      description: z.string().max(5000).optional(),
      priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
      taskType: z.enum(['cae_analysis', 'design', 'review', 'testing', 'documentation', 'meeting', 'other']).optional(),
      assigneeId: z.string().uuid().optional(),
      reporterId: z.string().uuid().optional(),
      estimatedHours: z.number().optional(),
      startDate: z.string().optional(),
      dueDate: z.string().optional(),
      tags: z.array(z.string()).max(10).default([]),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const task = await taskService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: task }, 201);
  },
);

// PATCH /api/v1/tasks/:id
taskRoutes.patch(
  '/:id',
  rbacMiddleware({ resource: 'tasks', action: 'update' }),
  zValidator(
    'json',
    z.object({
      title: z.string().min(1).max(500).optional(),
      description: z.string().max(5000).optional(),
      status: z.enum(['todo', 'in_progress', 'in_review', 'blocked', 'done', 'cancelled']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
      assigneeId: z.string().uuid().optional(),
      estimatedHours: z.number().optional(),
      actualHours: z.number().optional(),
      dueDate: z.string().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const taskId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');
    const expectedVersion = Number(ctx.req.header('If-Match') || '0');

    const task = await taskService.update(
      tenantId, taskId, userId, input, expectedVersion, correlationId,
    );
    return ctx.json({ success: true, data: task });
  },
);

// POST /api/v1/tasks/:id/comments
taskRoutes.post(
  '/:id/comments',
  rbacMiddleware({ resource: 'tasks', action: 'update' }),
  zValidator(
    'json',
    z.object({
      content: z.string().min(1).max(5000),
      commentType: z.string().max(30).optional(),
    }),
  ),
  async (ctx) => {
    const { content, commentType } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const taskId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const comment = await taskService.addComment(
      tenantId, taskId, userId, content, commentType || 'comment', correlationId,
    );
    return ctx.json({ success: true, data: comment }, 201);
  },
);

// POST /api/v1/tasks/:id/time
taskRoutes.post(
  '/:id/time',
  rbacMiddleware({ resource: 'tasks', action: 'update' }),
  zValidator(
    'json',
    z.object({
      workDate: z.string(),
      hours: z.number().min(0.25).max(24),
      description: z.string().max(1000).optional(),
    }),
  ),
  async (ctx) => {
    const { workDate, hours, description } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const taskId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const entry = await taskService.logTime(
      tenantId, taskId, userId, workDate, hours, description || null, correlationId,
    );
    return ctx.json({ success: true, data: entry }, 201);
  },
);

// DELETE /api/v1/tasks/:id
taskRoutes.delete(
  '/:id',
  rbacMiddleware({ resource: 'tasks', action: 'delete' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const taskId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    await taskService.delete(tenantId, taskId, userId, correlationId);
    return ctx.json({ success: true, data: { deleted: true } });
  },
);
