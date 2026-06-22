// Document management routes
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { documentService } from '../modules/documents/documents.service.js';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';
import { ValidationError } from '../shared/middleware/error.middleware.js';
import { translateErrorCode } from '../infrastructure/i18n/index.js';
import { DEFAULT_LOCALE, type SupportedLocale } from '@qms/i18n';

export const documentRoutes = new Hono();

// All document routes require documents:read
documentRoutes.use('*', rbacMiddleware({ resource: 'documents', action: 'read' }));

// GET /api/v1/documents
documentRoutes.get('/', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const status = ctx.req.query('status');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await documentService.list(tenantId, { status, page, pageSize });

  return ctx.json({ success: true, ...result });
});

// GET /api/v1/documents/:id
documentRoutes.get('/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const documentId = ctx.req.param('id');

  const doc = await documentService.findById(tenantId, documentId);
  return ctx.json({ success: true, data: doc });
});

// POST /api/v1/documents
documentRoutes.post(
  '/',
  rbacMiddleware({ resource: 'documents', action: 'create' }),
  zValidator(
    'json',
    z.object({
      categoryId: z.string().uuid(),
      title: z.string().min(3).max(500),
      description: z.string().max(2000).optional(),
      tags: z.array(z.string()).max(10).default([]),
      content: z.object({
        format: z.enum(['markdown', 'html', 'pdf', 'docx']),
        body: z.string().min(1),
      }),
      reviewerId: z.string().uuid().optional(),
      approverId: z.string().uuid().optional(),
      reviewDueDate: z.string().optional(),
      nextReviewDate: z.string().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const doc = await documentService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: doc }, 201);
  },
);

// PATCH /api/v1/documents/:id
documentRoutes.patch(
  '/:id',
  rbacMiddleware({ resource: 'documents', action: 'update' }),
  zValidator(
    'json',
    z.object({
      title: z.string().min(3).max(500).optional(),
      description: z.string().max(2000).optional(),
      status: z.string().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const documentId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');
    const expectedVersion = Number(ctx.req.header('If-Match') || '0');

    const doc = await documentService.update(
      tenantId,
      documentId,
      userId,
      input,
      expectedVersion,
      correlationId,
    );

    return ctx.json({ success: true, data: doc });
  },
);

// POST /api/v1/documents/:id/submit
documentRoutes.post(
  '/:id/submit',
  rbacMiddleware({ resource: 'documents', action: 'update' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const documentId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');
    const expectedVersion = Number(ctx.req.header('If-Match') || '0');

    const doc = await documentService.submitForReview(
      tenantId,
      documentId,
      userId,
      expectedVersion,
      correlationId,
    );

    return ctx.json({ success: true, data: doc });
  },
);

// GET /api/v1/documents/:id/versions
documentRoutes.get(
  '/:id/versions',
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const documentId = ctx.req.param('id');

    const versions = await documentService.getVersionHistory(tenantId, documentId);
    return ctx.json({ success: true, data: versions });
  },
);

// GET /api/v1/documents/:id/versions/diff?from=1&to=2
documentRoutes.get(
  '/:id/versions/diff',
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const documentId = ctx.req.param('id');
    const fromVersion = Number(ctx.req.query('from'));
    const toVersion = Number(ctx.req.query('to'));

    if (!fromVersion || !toVersion) {
      return ctx.json(
        { success: false, error: { code: 'VALIDATION_001', message: 'Validation error. Please check your input.' } },
        400,
      );
    }

    const diff = await documentService.diffVersions(tenantId, documentId, fromVersion, toVersion);
    return ctx.json({ success: true, data: diff });
  },
);

// POST /api/v1/documents/:id/versions
documentRoutes.post(
  '/:id/versions',
  rbacMiddleware({ resource: 'documents', action: 'update' }),
  zValidator(
    'json',
    z.object({
      content: z.object({
        format: z.enum(['markdown', 'html', 'pdf', 'docx']),
        body: z.string().min(1),
      }),
      changeDescription: z.string().min(1).max(2000),
      changeReason: z.string().max(1000).optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const documentId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');
    const expectedVersion = Number(ctx.req.header('If-Match') || '0');

    const result = await documentService.createVersion(
      tenantId,
      documentId,
      userId,
      input,
      expectedVersion,
      correlationId,
    );

    return ctx.json({ success: true, data: result }, 201);
  },
);

// DELETE /api/v1/documents/:id
documentRoutes.delete(
  '/:id',
  rbacMiddleware({ resource: 'documents', action: 'delete' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const documentId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    await documentService.delete(tenantId, documentId, userId, correlationId);
    return ctx.json({ success: true, data: { deleted: true } });
  },
);
