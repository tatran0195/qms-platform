// Documents Service Tests — CRUD, optimistic locking, number generation, state transitions
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockDb } from '../../../test/mock-db.js';
import { TENANT_ID, USER_ID, CORRELATION_ID, createTestDocument } from '../../../test/test-data.js';

// --- Mock setup ---
let mockDb: ReturnType<typeof createMockDb>;

vi.mock('../../../infrastructure/database/db.js', () => ({
  getDb: () => mockDb,
}));

vi.mock('../../../modules/audit/audit.service.js', () => ({
  auditService: { log: vi.fn().mockResolvedValue(undefined) },
}));

vi.mock('../../../infrastructure/event-bus/redis-event-bus.js', () => ({
  getEventBus: () => ({ publish: vi.fn().mockResolvedValue(undefined), subscribe: vi.fn() }),
}));

// Import after mocks
const { DocumentService } = await import('../documents.service.js');
const { ConcurrencyError, NotFoundError } = await import('../../../shared/middleware/error.middleware.js');

describe('DocumentService', () => {
  let service: DocumentService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new DocumentService();
  });

  describe('findById', () => {
    it('returns a document when found', async () => {
      const testDoc = createTestDocument();
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(testDoc);

      const result = await service.findById(TENANT_ID, testDoc.id);

      expect(result).toEqual(testDoc);
      expect(mockDb.selectFrom).toHaveBeenCalledWith('documents');
    });

    it('throws NotFoundError when document does not exist', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);

      await expect(service.findById(TENANT_ID, 'nonexistent-id'))
        .rejects.toThrow(NotFoundError);
    });
  });

  describe('list', () => {
    it('returns paginated documents', async () => {
      const docs = [createTestDocument(), createTestDocument()];
      mockDb._selectChain.execute.mockResolvedValueOnce(docs);
      mockDb._setCountResult([{ total: 2 }]);

      const result = await service.list(TENANT_ID, { page: 1, pageSize: 20 });

      expect(result.data).toEqual(docs);
      expect(result.meta.total).toBe(2);
      expect(result.meta.page).toBe(1);
      expect(result.meta.totalPages).toBe(1);
    });

    it('filters by status', async () => {
      mockDb._selectChain.execute.mockResolvedValue([]);
      mockDb._setCountResult([{ total: 0 }]);

      await service.list(TENANT_ID, { status: 'draft', page: 1, pageSize: 20 });

      expect(mockDb.selectFrom).toHaveBeenCalledWith('documents');
    });
  });

  describe('update — optimistic concurrency', () => {
    it('throws ConcurrencyError when version mismatch', async () => {
      const existingDoc = createTestDocument({ version: 5 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(existingDoc);

      await expect(
        service.update(TENANT_ID, existingDoc.id, USER_ID, { title: 'Updated' }, 3, CORRELATION_ID)
      ).rejects.toThrow(ConcurrencyError);
    });

    it('throws ConcurrencyError when DB version changed during update', async () => {
      const existingDoc = createTestDocument({ version: 1 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(existingDoc);
      mockDb._updateChain.executeTakeFirst.mockResolvedValue(undefined);

      await expect(
        service.update(TENANT_ID, existingDoc.id, USER_ID, { title: 'Updated' }, 1, CORRELATION_ID)
      ).rejects.toThrow(ConcurrencyError);
    });
  });

  describe('submitForReview — state machine guard', () => {
    it('allows transition from draft to in_review', async () => {
      const draftDoc = createTestDocument({ status: 'draft', version: 1 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(draftDoc);
      const updatedDoc = { ...draftDoc, status: 'in_review', version: 2 };
      mockDb._updateChain.executeTakeFirst.mockResolvedValue(updatedDoc);

      const result = await service.submitForReview(TENANT_ID, draftDoc.id, USER_ID, 1, CORRELATION_ID);

      expect(result.status).toBe('in_review');
    });

    it('rejects transition from published state', async () => {
      const publishedDoc = createTestDocument({ status: 'published', version: 1 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(publishedDoc);

      await expect(
        service.submitForReview(TENANT_ID, publishedDoc.id, USER_ID, 1, CORRELATION_ID)
      ).rejects.toThrow('Document cannot be submitted from current state');
    });

    it('rejects transition from in_review state', async () => {
      const inReviewDoc = createTestDocument({ status: 'in_review', version: 1 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(inReviewDoc);

      await expect(
        service.submitForReview(TENANT_ID, inReviewDoc.id, USER_ID, 1, CORRELATION_ID)
      ).rejects.toThrow('Document cannot be submitted from current state');
    });

    it('allows resubmission from rejected state', async () => {
      const rejectedDoc = createTestDocument({ status: 'rejected', version: 1 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(rejectedDoc);
      const updatedDoc = { ...rejectedDoc, status: 'in_review', version: 2 };
      mockDb._updateChain.executeTakeFirst.mockResolvedValue(updatedDoc);

      const result = await service.submitForReview(TENANT_ID, rejectedDoc.id, USER_ID, 1, CORRELATION_ID);

      expect(result.status).toBe('in_review');
    });
  });

  describe('delete', () => {
    it('throws NotFoundError for non-existent document', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);

      await expect(
        service.delete(TENANT_ID, 'nonexistent', USER_ID, CORRELATION_ID)
      ).rejects.toThrow(NotFoundError);
    });
  });
});
