// Tasks Service Tests — CRUD, status transitions, comments, time logging
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockDb } from '../../../test/mock-db.js';
import { TENANT_ID, USER_ID, CORRELATION_ID, createTestTask } from '../../../test/test-data.js';

let mockDb: ReturnType<typeof createMockDb>;

vi.mock('../../../infrastructure/database/db.js', () => ({ getDb: () => mockDb }));
vi.mock('../../../modules/audit/audit.service.js', () => ({
  auditService: { log: vi.fn().mockResolvedValue(undefined) },
}));

const { TaskService } = await import('../tasks.service.js');
const { ConcurrencyError, NotFoundError } = await import('../../../shared/middleware/error.middleware.js');

describe('TaskService', () => {
  let service: TaskService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new TaskService();
  });

  describe('findById', () => {
    it('returns task when found', async () => {
      const task = createTestTask();
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(task);
      const result = await service.findById(TENANT_ID, task.id);
      expect(result).toEqual(task);
    });

    it('throws NotFoundError when missing', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.findById(TENANT_ID, 'bad')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list with filters', () => {
    it('returns tasks filtered by project', async () => {
      const tasks = [createTestTask()];
      mockDb._selectChain.execute.mockResolvedValueOnce(tasks);
      mockDb._setCountResult([{ total: 1 }]);
      const result = await service.list(TENANT_ID, { projectId: 'proj-1', page: 1, pageSize: 20 });
      expect(result.data).toEqual(tasks);
      expect(result.meta.total).toBe(1);
    });
  });

  describe('update — concurrency', () => {
    it('throws ConcurrencyError on version mismatch', async () => {
      const existing = createTestTask({ version: 3 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(existing);
      await expect(
        service.update(TENANT_ID, existing.id, USER_ID, { title: 'Updated' }, 1, CORRELATION_ID)
      ).rejects.toThrow(ConcurrencyError);
    });
  });

  describe('addComment', () => {
    it('throws NotFoundError for non-existent task', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(
        service.addComment(TENANT_ID, 'bad', USER_ID, 'Hello', 'comment', CORRELATION_ID)
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('logTime', () => {
    it('throws NotFoundError for non-existent task', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(
        service.logTime(TENANT_ID, 'bad', USER_ID, '2026-06-21', 4, 'work', CORRELATION_ID)
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('delete', () => {
    it('throws NotFoundError for non-existent task', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.delete(TENANT_ID, 'bad', USER_ID, CORRELATION_ID)).rejects.toThrow(NotFoundError);
    });
  });
});
