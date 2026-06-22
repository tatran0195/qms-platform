// Notification routes
import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { notificationService } from '../modules/notifications/notifications.service.js';

export const notificationRoutes = new Hono();

// GET /api/v1/notifications
notificationRoutes.get('/', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const userId = ctx.get('userId');
  const isRead = ctx.req.query('isRead') === 'true' ? true : ctx.req.query('isRead') === 'false' ? false : undefined;
  const type = ctx.req.query('type');
  const page = Number(ctx.req.query('page') || 1);
  const pageSize = Number(ctx.req.query('pageSize') || 20);

  const result = await notificationService.list(tenantId, userId, { isRead, type, page, pageSize });
  return ctx.json({ success: true, ...result });
});

// GET /api/v1/notifications/unread-count
notificationRoutes.get('/unread-count', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const userId = ctx.get('userId');

  const result = await notificationService.getUnreadCount(tenantId, userId);
  return ctx.json({ success: true, data: result });
});

// PATCH /api/v1/notifications/:id/read
notificationRoutes.patch('/:id/read', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const notificationId = ctx.req.param('id');
  const userId = ctx.get('userId');

  const notification = await notificationService.markRead(tenantId, notificationId, userId);
  return ctx.json({ success: true, data: notification });
});

// POST /api/v1/notifications/mark-all-read
notificationRoutes.post('/mark-all-read', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const userId = ctx.get('userId');

  await notificationService.markAllRead(tenantId, userId);
  return ctx.json({ success: true, data: { markedAllRead: true } });
});

// DELETE /api/v1/notifications/:id
notificationRoutes.delete('/:id', async (ctx) => {
  const tenantId = ctx.get('tenantId');
  const notificationId = ctx.req.param('id');
  const userId = ctx.get('userId');

  await notificationService.delete(tenantId, notificationId, userId);
  return ctx.json({ success: true, data: { deleted: true } });
});
