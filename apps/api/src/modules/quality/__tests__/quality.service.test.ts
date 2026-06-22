// Quality Service Tests — CAPA and NCR CRUD, state transitions, concurrency
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockDb } from '../../../test/mock-db.js';
import { TENANT_ID, USER_ID, CORRELATION_ID, createTestCAPA, createTestNCR } from '../../../test/test-data.js';

let mockDb: ReturnType<typeof createMockDb>;

vi.mock('../../../infrastructure/database/db.js', () => ({ getDb: () => mockDb }));
vi.mock('../../../modules/audit/audit.service.js', () => ({
  auditService: { log: vi.fn().mockResolvedValue(undefined) },
}));

const { CAPAService, NCRService } = await import('../quality.service.js');
const { ConcurrencyError, NotFoundError } = await import('../../../shared/middleware/error.middleware.js');

describe('CAPAService', () => {
  let service: CAPAService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new CAPAService();
  });

  describe('findById', () => {
    it('returns CAPA when found', async () => {
      const capa = createTestCAPA();
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(capa);
      const result = await service.findById(TENANT_ID, capa.id);
      expect(result).toEqual(capa);
    });

    it('throws NotFoundError when missing', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.findById(TENANT_ID, 'bad')).rejects.toThrow(NotFoundError);
    });
  });

  describe('list', () => {
    it('returns CAPAs filtered by type', async () => {
      const capas = [createTestCAPA({ capa_type: 'corrective' })];
      mockDb._selectChain.execute.mockResolvedValueOnce(capas);
      mockDb._setCountResult([{ total: 1 }]);
      const result = await service.list(TENANT_ID, { capaType: 'corrective', page: 1, pageSize: 20 });
      expect(result.data).toEqual(capas);
      expect(result.meta.total).toBe(1);
    });
  });

  describe('update — concurrency', () => {
    it('throws ConcurrencyError on version mismatch', async () => {
      const existing = createTestCAPA({ version: 5 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(existing);
      await expect(
        service.update(TENANT_ID, existing.id, USER_ID, { rootCause: 'bad' }, 2, CORRELATION_ID)
      ).rejects.toThrow(ConcurrencyError);
    });
  });

  describe('addAction', () => {
    it('throws NotFoundError for non-existent CAPA', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(
        service.addAction(TENANT_ID, 'bad', USER_ID, { actionType: 'corrective', description: 'Fix' }, CORRELATION_ID)
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('delete', () => {
    it('throws NotFoundError for non-existent CAPA', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.delete(TENANT_ID, 'bad', USER_ID, CORRELATION_ID)).rejects.toThrow(NotFoundError);
    });
  });
});

describe('NCRService', () => {
  let service: NCRService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new NCRService();
  });

  describe('findById', () => {
    it('returns NCR when found', async () => {
      const ncr = createTestNCR();
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(ncr);
      expect(await service.findById(TENANT_ID, ncr.id)).toEqual(ncr);
    });

    it('throws NotFoundError when missing', async () => {
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
      await expect(service.findById(TENANT_ID, 'bad')).rejects.toThrow(NotFoundError);
    });
  });

  describe('update — concurrency', () => {
    it('throws ConcurrencyError on version mismatch', async () => {
      const existing = createTestNCR({ version: 4 });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(existing);
      await expect(
        service.update(TENANT_ID, existing.id, USER_ID, { disposition: 'use as is' }, 1, CORRELATION_ID)
      ).rejects.toThrow(ConcurrencyError);
    });
  });
});
