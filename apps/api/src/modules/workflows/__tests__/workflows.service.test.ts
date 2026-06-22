// Workflow Engine Tests — definition validation, instance lifecycle, state machine, transitions
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createMockDb } from '../../../test/mock-db.js';
import { TENANT_ID, USER_ID, CORRELATION_ID, createTestWorkflowDefinition, createTestWorkflowInstance } from '../../../test/test-data.js';

let mockDb: ReturnType<typeof createMockDb>;

vi.mock('../../../infrastructure/database/db.js', () => ({ getDb: () => mockDb }));
vi.mock('../../../modules/audit/audit.service.js', () => ({
  auditService: { log: vi.fn().mockResolvedValue(undefined) },
}));
vi.mock('../../../infrastructure/event-bus/redis-event-bus.js', () => ({
  getEventBus: () => ({ publish: vi.fn().mockResolvedValue(undefined), subscribe: vi.fn() }),
}));

const { WorkflowDefinitionService, WorkflowInstanceService } = await import('../workflows.service.js');

describe('WorkflowDefinitionService', () => {
  let service: WorkflowDefinitionService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new WorkflowDefinitionService();
  });

  describe('validateDefinition', () => {
    it('accepts a valid workflow definition', () => {
      const validDef = createTestWorkflowDefinition().definition;
      expect(() => (service as any).validateDefinition(validDef)).not.toThrow();
    });

    it('rejects definition with no states', () => {
      expect(() => (service as any).validateDefinition({ states: [], transitions: [] }))
        .toThrow('Workflow must have at least one state');
    });

    it('rejects definition with no initial state', () => {
      const noInitial = {
        states: [
          { name: 'draft', label: 'Draft', isInitial: false, isFinal: false },
          { name: 'done', label: 'Done', isInitial: false, isFinal: true },
        ],
        transitions: [],
      };
      expect(() => (service as any).validateDefinition(noInitial))
        .toThrow('Workflow must have exactly one initial state');
    });

    it('rejects definition with multiple initial states', () => {
      const multiInitial = {
        states: [
          { name: 'a', label: 'A', isInitial: true, isFinal: false },
          { name: 'b', label: 'B', isInitial: true, isFinal: false },
        ],
        transitions: [],
      };
      expect(() => (service as any).validateDefinition(multiInitial))
        .toThrow('Workflow must have exactly one initial state');
    });

    it('rejects transition targeting unknown state', () => {
      const badTarget = {
        states: [{ name: 'draft', label: 'Draft', isInitial: true, isFinal: false }],
        transitions: [{ name: 'go', label: 'Go', from: ['draft'], to: 'nonexistent' }],
      };
      expect(() => (service as any).validateDefinition(badTarget)).toThrow('targets unknown state');
    });

    it('rejects transition from unknown source state', () => {
      const badSource = {
        states: [{ name: 'draft', label: 'Draft', isInitial: true, isFinal: true }],
        transitions: [{ name: 'go', label: 'Go', from: ['nonexistent'], to: 'draft' }],
      };
      expect(() => (service as any).validateDefinition(badSource)).toThrow('unknown source state');
    });
  });
});

describe('WorkflowInstanceService', () => {
  let service: WorkflowInstanceService;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDb = createMockDb();
    service = new WorkflowInstanceService();
  });

  describe('transition — state machine validation', () => {
    it('rejects invalid transition from current state', async () => {
      const instance = createTestWorkflowInstance({ current_state: 'approved', status: 'running' });
      const definition = createTestWorkflowDefinition();
      mockDb._selectChain.executeTakeFirst
        .mockResolvedValueOnce(instance)
        .mockResolvedValueOnce(definition);

      await expect(
        service.transition(TENANT_ID, instance.id, 'submit', USER_ID, null, CORRELATION_ID)
      ).rejects.toThrow('Invalid transition "submit" from state "approved"');
    });

    it('rejects transition on completed workflow', async () => {
      const instance = createTestWorkflowInstance({ status: 'completed' });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(instance);
      await expect(
        service.transition(TENANT_ID, instance.id, 'approve', USER_ID, null, CORRELATION_ID)
      ).rejects.toThrow('Cannot transition a completed or cancelled workflow');
    });

    it('rejects transition on cancelled workflow', async () => {
      const instance = createTestWorkflowInstance({ status: 'cancelled' });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(instance);
      await expect(
        service.transition(TENANT_ID, instance.id, 'approve', USER_ID, null, CORRELATION_ID)
      ).rejects.toThrow('Cannot transition a completed or cancelled workflow');
    });
  });

  describe('cancel', () => {
    it('rejects cancellation of already-completed workflow', async () => {
      const instance = createTestWorkflowInstance({ status: 'completed' });
      mockDb._selectChain.executeTakeFirst.mockResolvedValue(instance);
      await expect(
        service.cancel(TENANT_ID, instance.id, USER_ID, 'no longer needed', CORRELATION_ID)
      ).rejects.toThrow('Can only cancel running workflows');
    });
  });
});
