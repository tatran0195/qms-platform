// Quality management routes — CAPA and NCR
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { capaService, ncrService } from '../modules/quality/quality.service.js';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';

export const qualityRoutes = new Hono();

qualityRoutes.use('*', rbacMiddleware({ resource: 'quality', action: 'read' }));

// ─── CAPA Routes ─────────────────────────────────────────────────────

// GET /api/v1/quality/capas
qualityRoutes.get('/capas', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const status = ctx.req.query('status');
  const capaType = ctx.req.query('capaType');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await capaService.list(tenantId, { status, capaType, page, pageSize });
  return ctx.json({ success: true, ...result });
});

// GET /api/v1/quality/capas/:id
qualityRoutes.get('/capas/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const capaId = ctx.req.param('id');

  const capa = await capaService.findById(tenantId, capaId);
  return ctx.json({ success: true, data: capa });
});

// POST /api/v1/quality/capas
qualityRoutes.post(
  '/capas',
  rbacMiddleware({ resource: 'quality', action: 'create' }),
  zValidator(
    'json',
    z.object({
      title: z.string().min(1).max(500),
      description: z.string().min(1),
      capaType: z.enum(['corrective', 'preventive']),
      source: z.enum(['audit', 'customer_complaint', 'internal_review', 'process_deviation', 'management_review', 'other']).optional(),
      severity: z.enum(['minor', 'major', 'critical']).optional(),
      priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
      projectId: z.string().uuid().optional(),
      ownerId: z.string().uuid().optional(),
      targetDate: z.string().optional(),
      tags: z.array(z.string()).max(10).default([]),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const capa = await capaService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: capa }, 201);
  },
);

// PATCH /api/v1/quality/capas/:id
qualityRoutes.patch(
  '/capas/:id',
  rbacMiddleware({ resource: 'quality', action: 'update' }),
  zValidator(
    'json',
    z.object({
      title: z.string().min(1).max(500).optional(),
      description: z.string().optional(),
      status: z.enum(['open', 'investigating', 'action_planned', 'in_progress', 'pending_verification', 'effectiveness_check', 'closed', 'rejected']).optional(),
      rootCause: z.string().optional(),
      containmentAction: z.string().optional(),
      correctiveAction: z.string().optional(),
      preventiveAction: z.string().optional(),
      effectivenessResult: z.string().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const capaId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');
    const expectedVersion = Number(ctx.req.header('If-Match') || '0');

    const capa = await capaService.update(
      tenantId, capaId, userId, input, expectedVersion, correlationId,
    );
    return ctx.json({ success: true, data: capa });
  },
);

// POST /api/v1/quality/capas/:id/actions
qualityRoutes.post(
  '/capas/:id/actions',
  rbacMiddleware({ resource: 'quality', action: 'update' }),
  zValidator(
    'json',
    z.object({
      actionType: z.enum(['correction', 'corrective', 'preventive']),
      description: z.string().min(1),
      assignedTo: z.string().uuid().optional(),
      dueDate: z.string().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const capaId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const action = await capaService.addAction(tenantId, capaId, userId, input, correlationId);
    return ctx.json({ success: true, data: action }, 201);
  },
);

// DELETE /api/v1/quality/capas/:id
qualityRoutes.delete(
  '/capas/:id',
  rbacMiddleware({ resource: 'quality', action: 'delete' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const capaId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    await capaService.delete(tenantId, capaId, userId, correlationId);
    return ctx.json({ success: true, data: { deleted: true } });
  },
);

// ─── NCR Routes ──────────────────────────────────────────────────────

// GET /api/v1/quality/ncrs
qualityRoutes.get('/ncrs', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const status = ctx.req.query('status');
  const ncrType = ctx.req.query('ncrType');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await ncrService.list(tenantId, { status, ncrType, page, pageSize });
  return ctx.json({ success: true, ...result });
});

// GET /api/v1/quality/ncrs/:id
qualityRoutes.get('/ncrs/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const ncrId = ctx.req.param('id');

  const ncr = await ncrService.findById(tenantId, ncrId);
  return ctx.json({ success: true, data: ncr });
});

// POST /api/v1/quality/ncrs
qualityRoutes.post(
  '/ncrs',
  rbacMiddleware({ resource: 'quality', action: 'create' }),
  zValidator(
    'json',
    z.object({
      title: z.string().min(1).max(500),
      description: z.string().min(1),
      ncrType: z.enum(['product', 'process', 'system', 'supplier']),
      severity: z.enum(['minor', 'major', 'critical']).optional(),
      projectId: z.string().uuid().optional(),
      documentId: z.string().uuid().optional(),
      detectedBy: z.string().uuid().optional(),
      ownerId: z.string().uuid().optional(),
      detectionDate: z.string(),
      targetResolution: z.string().optional(),
      tags: z.array(z.string()).max(10).default([]),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const ncr = await ncrService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: ncr }, 201);
  },
);

// PATCH /api/v1/quality/ncrs/:id
qualityRoutes.patch(
  '/ncrs/:id',
  rbacMiddleware({ resource: 'quality', action: 'update' }),
  zValidator(
    'json',
    z.object({
      title: z.string().min(1).max(500).optional(),
      description: z.string().optional(),
      status: z.enum(['identified', 'under_investigation', 'action_required', 'action_in_progress', 'verification_pending', 'closed', 'escalated']).optional(),
      disposition: z.string().optional(),
      targetResolution: z.string().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const ncrId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');
    const expectedVersion = Number(ctx.req.header('If-Match') || '0');

    const ncr = await ncrService.update(
      tenantId, ncrId, userId, input, expectedVersion, correlationId,
    );
    return ctx.json({ success: true, data: ncr });
  },
);

// DELETE /api/v1/quality/ncrs/:id
qualityRoutes.delete(
  '/ncrs/:id',
  rbacMiddleware({ resource: 'quality', action: 'delete' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const ncrId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    await ncrService.delete(tenantId, ncrId, userId, correlationId);
    return ctx.json({ success: true, data: { deleted: true } });
  },
);
