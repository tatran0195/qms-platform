// Projects Service Tests — CRUD, optimistic locking, member management
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockDb } from '../../../test/mock-db.js';
import { TENANT_ID, USER_ID, CORRELATION_ID, createTestProject } from '../../../test/test-data.js';

let mockDb: ReturnType<typeof createMockDb>;

vi.mock('../../../infrastructure/database/db.js', () => ({
  getDb: () => mockDb,
}));

vi.mock('../../../modules/audit/audit.service.js', () => ({
  auditService: { log: vi.fn().mockResolvedValue(undefined) },
}));

const { ProjectService } = await import('../projects.service.js');
const { ConcurrencyError, NotFoundError } = await import('../../../shared/middleware/error.middleware.js');

describe('ProjectService', () => {
  let service: ProjectService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new ProjectService();
  });

  describe('findById', () => {
    it('returns project when found', async () => {
      const project = createTestProject();
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(project);

      const result = await service.findById(TENANT_ID, project.id);
      expect(result).toEqual(project);
    });

    it('throws NotFoundError when project missing', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.findById(TENANT_ID, 'bad-id')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list', () => {
    it('returns paginated projects', async () => {
      const projects = [createTestProject(), createTestProject()];
      mockDb._selectChain.execute.mockResolvedValueOnce(projects);
      mockDb._setCountResult([{ total: 2 }]);

      const result = await service.list(TENANT_ID, { page: 1, pageSize: 20 });
      expect(result.data).toEqual(projects);
      expect(result.meta.total).toBe(2);
    });
  });

  describe('update — optimistic concurrency', () => {
    it('throws ConcurrencyError on version mismatch', async () => {
      const existing = createTestProject({ version: 5 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(existing);

      await expect(
        service.update(TENANT_ID, existing.id, USER_ID, { name: 'Updated' }, 3, CORRELATION_ID)
      ).rejects.toThrow(ConcurrencyError);
    });

    it('throws ConcurrencyError when DB update returns null', async () => {
      const existing = createTestProject({ version: 1 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(existing);
      mockDb._updateChain.executeTakeFirst.mockResolvedValue(undefined);

      await expect(
        service.update(TENANT_ID, existing.id, USER_ID, { name: 'Updated' }, 1, CORRELATION_ID)
      ).rejects.toThrow(ConcurrencyError);
    });
  });

  describe('addMember', () => {
    it('throws NotFoundError for non-existent project', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(
        service.addMember(TENANT_ID, 'bad-id', USER_ID, 'member-user', 'developer', 50, CORRELATION_ID)
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('delete', () => {
    it('throws NotFoundError for non-existent project', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.delete(TENANT_ID, 'bad-id', USER_ID, CORRELATION_ID)).rejects.toThrow(NotFoundError);
    });
  });
});
