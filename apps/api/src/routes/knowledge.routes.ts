// Knowledge Base routes — articles and categories
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { articleService, kbCategoryService } from '../modules/knowledge/knowledge.service.js';
import { rbacMiddleware } from '../shared/middleware/rbac.middleware.js';

export const knowledgeRoutes = new Hono();

knowledgeRoutes.use('*', rbacMiddleware({ resource: 'knowledge', action: 'read' }));

// ─── Categories ──────────────────────────────────────────────────────

// GET /api/v1/kb/categories
knowledgeRoutes.get('/categories', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const categories = await kbCategoryService.list(tenantId);
  return ctx.json({ success: true, data: categories });
});

// POST /api/v1/kb/categories
knowledgeRoutes.post(
  '/categories',
  rbacMiddleware({ resource: 'knowledge', action: 'create' }),
  zValidator(
    'json',
    z.object({
      name: z.string().min(1).max(255),
      description: z.string().max(2000).optional(),
      parentId: z.string().uuid().optional(),
      sortOrder: z.number().int().optional(),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const category = await kbCategoryService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: category }, 201);
  },
);

// ─── Articles ────────────────────────────────────────────────────────

// GET /api/v1/kb/articles
knowledgeRoutes.get('/articles', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const categoryId = ctx.req.query('categoryId');
  const status = ctx.req.query('status');
  const search = ctx.req.query('search');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await articleService.list(tenantId, { categoryId, status, search, page, pageSize });
  return ctx.json({ success: true, ...result });
});

// GET /api/v1/kb/articles/:id
knowledgeRoutes.get('/articles/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const articleId = ctx.req.param('id');

  const article = await articleService.findById(tenantId, articleId);
  return ctx.json({ success: true, data: article });
});

// POST /api/v1/kb/articles
knowledgeRoutes.post(
  '/articles',
  rbacMiddleware({ resource: 'knowledge', action: 'create' }),
  zValidator(
    'json',
    z.object({
      categoryId: z.string().uuid().optional(),
      title: z.string().min(1).max(500),
      summary: z.string().max(1000).optional(),
      content: z.record(z.unknown()),
      tags: z.array(z.string()).max(10).default([]),
    }),
  ),
  async (ctx) => {
    const input = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const article = await articleService.create(tenantId, userId, input, correlationId);
    return ctx.json({ success: true, data: article }, 201);
  },
);

// POST /api/v1/kb/articles/:id/versions
knowledgeRoutes.post(
  '/articles/:id/versions',
  rbacMiddleware({ resource: 'knowledge', action: 'update' }),
  zValidator(
    'json',
    z.object({
      content: z.record(z.unknown()),
      changeSummary: z.string().max(500).optional(),
    }),
  ),
  async (ctx) => {
    const { content, changeSummary } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const articleId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const version = await articleService.createVersion(
      tenantId, articleId, userId, content, changeSummary || '', correlationId,
    );
    return ctx.json({ success: true, data: version }, 201);
  },
);

// POST /api/v1/kb/articles/:id/publish
knowledgeRoutes.post(
  '/articles/:id/publish',
  rbacMiddleware({ resource: 'knowledge', action: 'update' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const articleId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    await articleService.publish(tenantId, articleId, userId, correlationId);
    return ctx.json({ success: true, data: { published: true } });
  },
);

// POST /api/v1/kb/articles/:id/comments
knowledgeRoutes.post(
  '/articles/:id/comments',
  zValidator(
    'json',
    z.object({
      content: z.string().min(1).max(5000),
      parentId: z.string().uuid().optional(),
    }),
  ),
  async (ctx) => {
    const { content, parentId } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const articleId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    const comment = await articleService.addComment(
      tenantId, articleId, userId, content, parentId || null, correlationId,
    );
    return ctx.json({ success: true, data: comment }, 201);
  },
);

// POST /api/v1/kb/articles/:id/vote
knowledgeRoutes.post(
  '/articles/:id/vote',
  zValidator(
    'json',
    z.object({ helpful: z.boolean() }),
  ),
  async (ctx) => {
    const { helpful } = ctx.req.valid('json');
    const tenantId = ctx.get('tenantId');
    const articleId = ctx.req.param('id');

    await articleService.voteHelpful(tenantId, articleId, helpful);
    return ctx.json({ success: true, data: { voted: true } });
  },
);

// DELETE /api/v1/kb/articles/:id
knowledgeRoutes.delete(
  '/articles/:id',
  rbacMiddleware({ resource: 'knowledge', action: 'delete' }),
  async (ctx) => {
    const tenantId = ctx.get('tenantId');
    const articleId = ctx.req.param('id');
    const userId = ctx.get('userId');
    const correlationId = ctx.get('correlationId');

    await articleService.delete(tenantId, articleId, userId, correlationId);
    return ctx.json({ success: true, data: { deleted: true } });
  },
);
