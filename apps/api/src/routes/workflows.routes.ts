// Workflow Engine routes — definitions and instances
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { workflowDefinitionService, workflowInstanceService } from '../modules/workflows/workflows.service.js';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';

export const workflowRoutes = new Hono();

workflowRoutes.use('*', rbacMiddleware({ resource: 'workflows', action: 'read' }));

// ─── Workflow Definitions ────────────────────────────────────────────

// GET /api/v1/workflows/definitions
workflowRoutes.get('/definitions', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const entityType = ctx.req.query('entityType');
  const isActive = ctx.req.query('isActive') === 'true' ? true : ctx.req.query('isActive') === 'false' ? false : undefined;
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await workflowDefinitionService.list(tenantId, { entityType, isActive, page, pageSize });
  return ctx.json({ success: true, ...result });
});

// GET /api/v1/workflows/definitions/:id
workflowRoutes.get('/definitions/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const defId = ctx.req.param('id');

  const def = await workflowDefinitionService.findById(tenantId, defId);
  return ctx.json({ success: true, data: def });
});

// POST /api/v1/workflows/definitions
workflowRoutes.post(
  '/definitions',
  rbacMiddleware({ resource: 'workflows', action: 'create' }),
  zValidator(
    'json',
    z.object({
      name: z.string().min(1).max(255),
      description: z.string().max(2000).optional(),
      entityType: z.string().min(1).max(100),
      definition: z.object({
        states: z.array(z.object({
          name: z.string(),
          label: z.string(),
          isInitial: z.boolean(),
          isFinal: z.boolean(),
          assignees: z.object({ roleId: z.string().optional(), userId: z.string().optional() }).optional(),
          onEnter: z.string().optional(),
          onExit: z.string().optional(),
        })),
        transitions: z.array(z.object({
          name: z.string(),
          label: z.string(),
          from: z.array(z.string()),
          to: z.string(),
          guard: z.string().optional(),
          action: z.string().optional(),
          requireAssignee: z.boolean().optional(),
        })),
      }),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const def = await workflowDefinitionService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: def }, 201);
  },
);

// POST /api/v1/workflows/definitions/:id/deactivate
workflowRoutes.post(
  '/definitions/:id/deactivate',
  rbacMiddleware({ resource: 'workflows', action: 'update' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const defId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    await workflowDefinitionService.deactivate(tenantId, defId, userId, correlationId);
    return ctx.json({ success: true, data: { deactivated: true } });
  },
);

// ─── Workflow Instances ──────────────────────────────────────────────

// POST /api/v1/workflows/instances/start
workflowRoutes.post(
  '/instances/start',
  rbacMiddleware({ resource: 'workflows', action: 'create' }),
  zValidator(
    'json',
    z.object({
      definitionId: z.string().uuid(),
      entityType: z.string().min(1).max(100),
      entityId: z.string().uuid(),
      contextData: z.record(z.unknown()).default({}),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const instance = await workflowInstanceService.start(
      tenantId, input.definitionId, input.entityType, input.entityId,
      userId, input.contextData, correlationId,
    );
    return ctx.json({ success: true, data: instance }, 201);
  },
);

// GET /api/v1/workflows/instances/:id
workflowRoutes.get('/instances/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const instanceId = ctx.req.param('id');

  const info = await workflowInstanceService.getStateInfo(tenantId, instanceId);
  return ctx.json({ success: true, data: info });
});

// POST /api/v1/workflows/instances/:id/transition
workflowRoutes.post(
  '/instances/:id/transition',
  rbacMiddleware({ resource: 'workflows', action: 'update' }),
  zValidator(
    'json',
    z.object({
      transitionName: z.string().min(1).max(100),
      comments: z.string().max(2000).optional(),
    }),
  ),
  async (ctx) => {
    const { transitionName, comments } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const instanceId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const instance = await workflowInstanceService.transition(
      tenantId, instanceId, transitionName, userId, comments || null, correlationId,
    );
    return ctx.json({ success: true, data: instance });
  },
);

// POST /api/v1/workflows/instances/:id/cancel
workflowRoutes.post(
  '/instances/:id/cancel',
  rbacMiddleware({ resource: 'workflows', action: 'update' }),
  zValidator(
    'json',
    z.object({ reason: z.string().min(1).max(2000) }),
  ),
  async (ctx) => {
    const { reason } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const instanceId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const instance = await workflowInstanceService.cancel(
      tenantId, instanceId, userId, reason, correlationId,
    );
    return ctx.json({ success: true, data: instance });
  },
);

// GET /api/v1/workflows/instances/:id/transitions
workflowRoutes.get('/instances/:id/transitions', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const instanceId = ctx.req.param('id');

  const transitions = await workflowInstanceService.getTransitions(tenantId, instanceId);
  return ctx.json({ success: true, data: transitions });
});
