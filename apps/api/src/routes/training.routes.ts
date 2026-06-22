// Training & Competency routes
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { trainingProgramService, trainingRecordService, userCompetencyService } from '../modules/training/training.service.js';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';

export const trainingRoutes = new Hono();

trainingRoutes.use('*', rbacMiddleware({ resource: 'training', action: 'read' }));

// ─── Training Programs ───────────────────────────────────────────────

// GET /api/v1/training/programs
trainingRoutes.get('/programs', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const status = ctx.req.query('status');
  const category = ctx.req.query('category');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await trainingProgramService.list(tenantId, { status, category, page, pageSize });
  return ctx.json({ success: true, ...result });
});

// GET /api/v1/training/programs/:id
trainingRoutes.get('/programs/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const programId = ctx.req.param('id');

  const program = await trainingProgramService.findById(tenantId, programId);
  return ctx.json({ success: true, data: program });
});

// POST /api/v1/training/programs
trainingRoutes.post(
  '/programs',
  rbacMiddleware({ resource: 'training', action: 'create' }),
  zValidator(
    'json',
    z.object({
      name: z.string().min(1).max(255),
      code: z.string().min(1).max(50),
      description: z.string().max(5000).optional(),
      category: z.string().max(100).optional(),
      targetRoles: z.array(z.string()).optional(),
      competencyIds: z.array(z.string().uuid()).optional(),
      durationHours: z.number().optional(),
      isMandatory: z.boolean().optional(),
      recurrenceMonths: z.number().int().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const program = await trainingProgramService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: program }, 201);
  },
);

// PATCH /api/v1/training/programs/:id
trainingRoutes.patch(
  '/programs/:id',
  rbacMiddleware({ resource: 'training', action: 'update' }),
  zValidator(
    'json',
    z.object({
      name: z.string().min(1).max(255).optional(),
      description: z.string().max(5000).optional(),
      status: z.enum(['draft', 'active', 'archived']).optional(),
      isMandatory: z.boolean().optional(),
      recurrenceMonths: z.number().int().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const programId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');
    const expectedVersion = Number(ctx.req.header('If-Match') || '0');

    const program = await trainingProgramService.update(
      tenantId, programId, userId, input, expectedVersion, correlationId,
    );
    return ctx.json({ success: true, data: program });
  },
);

// DELETE /api/v1/training/programs/:id
trainingRoutes.delete(
  '/programs/:id',
  rbacMiddleware({ resource: 'training', action: 'delete' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const programId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    await trainingProgramService.delete(tenantId, programId, userId, correlationId);
    return ctx.json({ success: true, data: { deleted: true } });
  },
);

// ─── Training Records ────────────────────────────────────────────────

// GET /api/v1/training/records
trainingRoutes.get('/records', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const userId = ctx.req.query('userId');
  const programId = ctx.req.query('programId');
  const status = ctx.req.query('status');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await trainingRecordService.list(tenantId, {
    userId, programId, status, page, pageSize,
  });
  return ctx.json({ success: true, ...result });
});

// POST /api/v1/training/records
trainingRoutes.post(
  '/records',
  rbacMiddleware({ resource: 'training', action: 'create' }),
  zValidator(
    'json',
    z.object({
      userId: z.string().uuid(),
      programId: z.string().uuid().optional(),
      moduleId: z.string().uuid().optional(),
      status: z.enum(['not_started', 'in_progress', 'completed', 'expired', 'failed']).optional(),
      score: z.number().int().min(0).max(100).optional(),
      passed: z.boolean().optional(),
      trainerId: z.string().uuid().optional(),
      notes: z.string().max(2000).optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const record = await trainingRecordService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: record }, 201);
  },
);

// POST /api/v1/training/records/:id/complete
trainingRoutes.post(
  '/records/:id/complete',
  rbacMiddleware({ resource: 'training', action: 'update' }),
  zValidator(
    'json',
    z.object({
      score: z.number().int().min(0).max(100),
      passed: z.boolean(),
    }),
  ),
  async (ctx) => {
    const { score, passed } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const recordId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const record = await trainingRecordService.complete(
      tenantId, recordId, userId, score, passed, correlationId,
    );
    return ctx.json({ success: true, data: record });
  },
);

// ─── User Competencies ───────────────────────────────────────────────

// GET /api/v1/training/competencies
trainingRoutes.get('/competencies', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const userId = ctx.req.query('userId');
  const competencyId = ctx.req.query('competencyId');
  const status = ctx.req.query('status');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await userCompetencyService.list(tenantId, {
    userId, competencyId, status, page, pageSize,
  });
  return ctx.json({ success: true, ...result });
});

// POST /api/v1/training/competencies
trainingRoutes.post(
  '/competencies',
  rbacMiddleware({ resource: 'training', action: 'create' }),
  zValidator(
    'json',
    z.object({
      userId: z.string().uuid(),
      competencyId: z.string().uuid(),
      currentLevel: z.number().int().min(0).max(5).optional(),
      status: z.enum(['active', 'expired', 'pending_validation']).optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const uc = await userCompetencyService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: uc }, 201);
  },
);

// POST /api/v1/training/competencies/:id/validate
trainingRoutes.post(
  '/competencies/:id/validate',
  rbacMiddleware({ resource: 'training', action: 'update' }),
  zValidator(
    'json',
    z.object({
      level: z.number().int().min(0).max(5),
    }),
  ),
  async (ctx) => {
    const { level } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const competencyId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const uc = await userCompetencyService.validate(
      tenantId, competencyId, userId, level, correlationId,
    );
    return ctx.json({ success: true, data: uc });
  },
);
