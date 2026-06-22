// Notification Service Tests — create, list, mark read, unread count
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockDb } from '../../../test/mock-db.js';
import { TENANT_ID, USER_ID, createTestNotification } from '../../../test/test-data.js';

let mockDb: ReturnType<typeof createMockDb>;

vi.mock('../../../infrastructure/database/db.js', () => ({ getDb: () => mockDb }));
vi.mock('../../../infrastructure/socket/socket.js', () => ({
  getIO: () => ({ to: () => ({ emit: vi.fn() }) }),
}));

const { NotificationService } = await import('../notifications.service.js');
const { NotFoundError } = await import('../../../shared/middleware/error.middleware.js');

describe('NotificationService', () => {
  let service: NotificationService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new NotificationService();
  });

  describe('create', () => {
    it('creates a notification', async () => {
      const notif = createTestNotification();
      mockDb._insertChain.executeTakeFirst.mockResolvedValue(notif);
      const result = await service.create(TENANT_ID, {
        userId: USER_ID, type: 'info', title: 'Test', message: 'Hello',
      });
      expect(result).toEqual(notif);
      expect(mockDb.insertInto).toHaveBeenCalledWith('notifications');
    });
  });

  describe('list', () => {
    it('returns paginated notifications for user', async () => {
      const notifs = [createTestNotification()];
      mockDb._selectChain.execute.mockResolvedValueOnce(notifs);
      mockDb._setCountResult([{ total: 1 }]);
      const result = await service.list(TENANT_ID, USER_ID, { page: 1, pageSize: 20 });
      expect(result.data).toEqual(notifs);
      expect(result.meta.total).toBe(1);
    });
  });

  describe('markRead', () => {
    it('throws NotFoundError for non-existent notification', async () => {
      mockDb._updateChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.markRead(TENANT_ID, 'bad', USER_ID)).rejects.toThrow(NotFoundError);
    });
  });

  describe('getUnreadCount', () => {
    it('returns count of unread notifications', async () => {
      mockDb._setCountResult([{ count: 5 }]);
      const result = await service.getUnreadCount(TENANT_ID, USER_ID);
      expect(result.count).toBe(5);
    });
  });

  describe('markAllRead', () => {
    it('updates all unread notifications', async () => {
      await service.markAllRead(TENANT_ID, USER_ID);
      expect(mockDb.updateTable).toHaveBeenCalledWith('notifications');
    });
  });
});
