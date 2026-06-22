// Training Service Tests — programs, records, competencies
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockDb } from '../../../test/mock-db.js';
import { TENANT_ID, USER_ID, CORRELATION_ID } from '../../../test/test-data.js';

let mockDb: ReturnType<typeof createMockDb>;

vi.mock('../../../infrastructure/database/db.js', () => ({ getDb: () => mockDb }));
vi.mock('../../../modules/audit/audit.service.js', () => ({
  auditService: { log: vi.fn().mockResolvedValue(undefined) },
}));

const { TrainingProgramService, TrainingRecordService, UserCompetencyService } = await import('../training.service.js');
const { NotFoundError } = await import('../../../shared/middleware/error.middleware.js');

describe('TrainingProgramService', () => {
  let service: TrainingProgramService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new TrainingProgramService();
  });

  it('throws NotFoundError when program missing', async () => {
    mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
    await expect(service.findById(TENANT_ID, 'bad')).rejects.toThrow(NotFoundError);
  });

  it('returns paginated programs', async () => {
    const programs = [{ id: '1', name: 'Safety Training', code: 'SAF-001', status: 'active' }];
    mockDb._selectChain.execute.mockResolvedValueOnce(programs);
    mockDb._setCountResult([{ total: 1 }]);
    const result = await service.list(TENANT_ID, { status: 'active', page: 1, pageSize: 20 });
    expect(result.data).toEqual(programs);
    expect(result.meta.total).toBe(1);
  });

  it('throws ConcurrencyError on version mismatch', async () => {
    const existing = { id: '1', version: 5, name: 'Safety', code: 'SAF', tenant_id: TENANT_ID };
    mockDb._selectChain.executeTakeFirst.mockResolvedValue(existing);
    await expect(
      service.update(TENANT_ID, '1', USER_ID, { name: 'Updated' }, 2, CORRELATION_ID)
    ).rejects.toThrow('Training program was modified by another user');
  });

  it('throws NotFoundError for non-existent program on delete', async () => {
    mockDb._selectChain.executeTakeFirst.mockResolvedValue(undefined);
    await expect(service.delete(TENANT_ID, 'bad', USER_ID, CORRELATION_ID)).rejects.toThrow(NotFoundError);
  });
});

describe('TrainingRecordService', () => {
  let service: TrainingRecordService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new TrainingRecordService();
  });

  it('throws NotFoundError for non-existent record on complete', async () => {
    mockDb._updateChain.executeTakeFirst.mockResolvedValue(undefined);
    await expect(
      service.complete(TENANT_ID, 'bad', USER_ID, 85, true, CORRELATION_ID)
    ).rejects.toThrow(NotFoundError);
  });
});

describe('UserCompetencyService', () => {
  let service: UserCompetencyService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new UserCompetencyService();
  });

  it('returns paginated competencies', async () => {
    const comps = [{ id: '1', user_id: USER_ID, competency_id: 'comp-1', status: 'active' }];
    mockDb._selectChain.execute.mockResolvedValueOnce(comps);
    mockDb._setCountResult([{ total: 1 }]);
    const result = await service.list(TENANT_ID, { userId: USER_ID, page: 1, pageSize: 20 });
    expect(result.data).toEqual(comps);
    expect(result.meta.total).toBe(1);
  });
});
