// Notification Service — creation, listing, mark-as-read, push via Socket.IO
import { getDb } from '../../infrastructure/database/db.js';
import { auditService } from '../audit/audit.service.js';
import { NotFoundError } from '../../shared/middleware/error.middleware.js';
import { getIO } from '../../infrastructure/socket/socket.js';

export interface CreateNotificationInput {
  userId: string;
  type: string;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  actionUrl?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  channel?: 'in_app' | 'email' | 'both';
}

export class NotificationService {
  async create(tenantId: string, input: CreateNotificationInput) {
    const db = getDb();

    const notification = await db
      .insertInto('notifications')
      .values({
        tenant_id: tenantId,
        user_id: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        entity_type: input.entityType || null,
        entity_id: input.entityId || null,
        action_url: input.actionUrl || null,
        is_read: false,
        priority: input.priority || 'normal',
        channel: input.channel || 'in_app',
      })
      .returningAll()
      .executeTakeFirst();

    // Push via Socket.IO if available
    try {
      const io = getIO();
      if (io) {
        io.to(`user:${input.userId}`).emit('notification', notification);
      }
    } catch {
      // Socket.IO not initialized (e.g., during tests) — that's OK
    }

    return notification;
  }

  async list(
    tenantId: string,
    userId: string,
    filters: { isRead?: boolean; type?: string; page?: number; pageSize?: number },
  ) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('notifications')
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', userId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    let countQuery = db
      .selectFrom('notifications')
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', userId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.isRead !== undefined) {
      query = query.where('is_read', '=', filters.isRead);
      countQuery = countQuery.where('is_read', '=', filters.isRead);
    }
    if (filters.type) {
      query = query.where('type', '=', filters.type);
      countQuery = countQuery.where('type', '=', filters.type);
    }

    const data = await query.selectAll().execute();
    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async markRead(tenantId: string, notificationId: string, userId: string) {
    const db = getDb();
    const result = await db
      .updateTable('notifications')
      .set({ is_read: true, read_at: new Date() })
      .where('id', '=', notificationId)
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', userId)
      .returningAll()
      .executeTakeFirst();

    if (!result) throw new NotFoundError('Notification');
    return result;
  }

  async markAllRead(tenantId: string, userId: string) {
    const db = getDb();
    await db
      .updateTable('notifications')
      .set({ is_read: true, read_at: new Date() })
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', userId)
      .where('is_read', '=', false)
      .execute();
  }

  async getUnreadCount(tenantId: string, userId: string) {
    const db = getDb();
    const result = await db
      .selectFrom('notifications')
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', userId)
      .where('is_read', '=', false)
      .select((eb) => eb.fn.countAll<number>().as('count'))
      .executeTakeFirst();

    return { count: Number(result?.count || 0) };
  }

  async delete(tenantId: string, notificationId: string, userId: string) {
    const db = getDb();
    await db
      .deleteFrom('notifications')
      .where('id', '=', notificationId)
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', userId)
      .execute();
  }
}

export const notificationService = new NotificationService();
