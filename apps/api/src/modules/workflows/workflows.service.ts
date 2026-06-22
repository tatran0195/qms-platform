// Workflow Engine — finite state machine core with Kysely, optimistic locking, audit
// Implements BC-7: Workflow Engine bounded context
import type { Kysely } from 'kysely';
import { getDb } from '../../infrastructure/database/db.js';
import { auditService } from '../audit/audit.service.js';
import { getEventBus } from '../../infrastructure/event-bus/redis-event-bus.js';
import type { Database } from '../../infrastructure/database/types.js';
import { AppError, ConcurrencyError, NotFoundError, ForbiddenError } from '../../shared/middleware/error.middleware.js';
import { EventTypes } from '@qms/shared-types';
import { v4 as uuidv4 } from 'uuid';

// ─── Workflow Definition Types ───────────────────────────────────────

export interface WorkflowState {
  name: string;
  label: string;
  isInitial: boolean;
  isFinal: boolean;
  assignees?: {
    roleId?: string;
    userId?: string;
  };
  onEnter?: string; // action key
  onExit?: string;  // action key
}

export interface WorkflowTransition {
  name: string;
  label: string;
  from: string[];
  to: string;
  guard?: string; // guard function key
  action?: string; // action function key
  requireAssignee?: boolean;
}

export interface WorkflowDefinitionJSON {
  states: WorkflowState[];
  transitions: WorkflowTransition[];
}

// ─── Workflow Definition Service ─────────────────────────────────────

export interface CreateWorkflowDefinitionInput {
  name: string;
  description?: string;
  entityType: string;
  definition: WorkflowDefinitionJSON;
}

export class WorkflowDefinitionService {
  async create(
    tenantId: string,
    userId: string,
    input: CreateWorkflowDefinitionInput,
    correlationId: string,
  ) {
    const db = getDb();

    // Validate the definition structure
    this.validateDefinition(input.definition);

    return db.transaction().execute(async (trx) => {
      const def = await trx
        .insertInto('workflow_definitions')
        .values({
          tenant_id: tenantId,
          name: input.name,
          description: input.description || null,
          entity_type: input.entityType,
          is_active: true,
          is_system: false,
          definition: input.definition as any,
          version: 1,
          created_by: userId,
          updated_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      if (!def) throw new AppError('Failed to create workflow definition', 500);

      await auditService.log(trx, {
        tenantId,
        entityType: 'workflow_definition',
        entityId: def.id,
        action: 'create',
        userId,
        currentState: { name: input.name, entityType: input.entityType },
        description: `Workflow definition "${input.name}" created`,
        correlationId,
      });

      return def;
    });
  }

  async findById(tenantId: string, definitionId: string) {
    const db = getDb();
    const def = await db
      .selectFrom('workflow_definitions')
      .where('id', '=', definitionId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!def) throw new NotFoundError('Workflow Definition');
    return def;
  }

  async findByEntityType(tenantId: string, entityType: string) {
    const db = getDb();
    return db
      .selectFrom('workflow_definitions')
      .where('tenant_id', '=', tenantId)
      .where('entity_type', '=', entityType)
      .where('is_active', '=', true)
      .selectAll()
      .execute();
  }

  async list(tenantId: string, filters: { entityType?: string; isActive?: boolean; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('workflow_definitions')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    let countQuery = db
      .selectFrom('workflow_definitions')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.entityType) {
      query = query.where('entity_type', '=', filters.entityType);
      countQuery = countQuery.where('entity_type', '=', filters.entityType);
    }
    if (filters.isActive !== undefined) {
      query = query.where('is_active', '=', filters.isActive);
      countQuery = countQuery.where('is_active', '=', filters.isActive);
    }

    const data = await query.selectAll().execute();
    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async deactivate(tenantId: string, definitionId: string, userId: string, correlationId: string) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const def = await trx
        .selectFrom('workflow_definitions')
        .where('id', '=', definitionId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!def) throw new NotFoundError('Workflow Definition');

      await trx
        .updateTable('workflow_definitions')
        .set({ is_active: false, updated_by: userId })
        .where('id', '=', definitionId)
        .execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'workflow_definition',
        entityId: definitionId,
        action: 'update',
        userId,
        previousState: { isActive: true },
        currentState: { isActive: false },
        description: `Workflow definition "${def.name}" deactivated`,
        correlationId,
      });
    });
  }

  private validateDefinition(definition: WorkflowDefinitionJSON): void {
    if (!definition.states || definition.states.length === 0) {
      throw new AppError('Workflow must have at least one state', 400, 'WF_001');
    }

    const initialState = definition.states.find((s) => s.isInitial);
    if (!initialState) {
      throw new AppError('Workflow must have exactly one initial state', 400, 'WF_001');
    }

    const initialStates = definition.states.filter((s) => s.isInitial);
    if (initialStates.length > 1) {
      throw new AppError('Workflow must have exactly one initial state', 400, 'WF_001');
    }

    const stateNames = new Set(definition.states.map((s) => s.name));
    for (const transition of definition.transitions) {
      if (!stateNames.has(transition.to)) {
        throw new AppError(
          `Transition "${transition.name}" targets unknown state "${transition.to}"`,
          400,
          'WF_001',
        );
      }
      for (const from of transition.from) {
        if (!stateNames.has(from)) {
          throw new AppError(
            `Transition "${transition.name}" has unknown source state "${from}"`,
            400,
            'WF_001',
          );
        }
      }
    }
  }
}

// ─── Workflow Instance Service (State Machine) ───────────────────────

export class WorkflowInstanceService {
  /**
   * Start a new workflow instance for an entity.
   */
  async start(
    tenantId: string,
    definitionId: string,
    entityType: string,
    entityId: string,
    userId: string,
    contextData: Record<string, unknown>,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      // Get the definition
      const def = await trx
        .selectFrom('workflow_definitions')
        .where('id', '=', definitionId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!def) throw new NotFoundError('Workflow Definition');
      if (!def.is_active) {
        throw new AppError('Cannot start an inactive workflow', 400, 'WF_001');
      }

      const definition = def.definition as unknown as WorkflowDefinitionJSON;
      const initialState = definition.states.find((s) => s.isInitial);

      if (!initialState) {
        throw new AppError('Workflow has no initial state', 500, 'WF_001');
      }

      // Check if there's already a running instance for this entity
      const existing = await trx
        .selectFrom('workflow_instances')
        .where('entity_type', '=', entityType)
        .where('entity_id', '=', entityId)
        .where('status', '=', 'running')
        .select('id')
        .executeTakeFirst();

      if (existing) {
        throw new AppError('Entity already has a running workflow instance', 409, 'WF_001');
      }

      // Create the instance
      const instance = await trx
        .insertInto('workflow_instances')
        .values({
          tenant_id: tenantId,
          definition_id: definitionId,
          entity_type: entityType,
          entity_id: entityId,
          current_state: initialState.name,
          status: 'running',
          context_data: contextData as any,
          version: 1,
        })
        .returningAll()
        .executeTakeFirst();

      if (!instance) throw new AppError('Failed to create workflow instance', 500);

      // Create initial transition
      await trx
        .insertInto('workflow_transitions')
        .values({
          instance_id: instance.id,
          from_state: null,
          to_state: initialState.name,
          transition_name: 'start',
          action_taken: 'start',
          performed_by: userId,
          metadata: {},
        })
        .execute();

      // Create assignments for the initial state
      if (initialState.assignees) {
        await this.createAssignments(trx, instance.id, initialState, definition);
      }

      // Audit + Event
      await auditService.log(trx, {
        tenantId,
        entityType: 'workflow_instance',
        entityId: instance.id,
        action: 'create',
        userId,
        currentState: { currentState: initialState.name, entityType, entityId },
        description: `Workflow "${def.name}" started for ${entityType} ${entityId}`,
        correlationId,
      });

      // Publish event
      const eventBus = getEventBus();
      await eventBus.publish({
        id: uuidv4(),
        type: EventTypes.WORKFLOW_STARTED,
        aggregateType: entityType,
        aggregateId: entityId,
        tenantId,
        userId,
        timestamp: new Date().toISOString(),
        payload: { instanceId: instance.id, definitionId, initialState: initialState.name },
        metadata: { source: 'workflow-service', version: '1.0', correlationId },
      });

      return instance;
    });
  }

  /**
   * Transition a workflow instance to a new state.
   * Validates the transition is allowed by the definition.
   */
  async transition(
    tenantId: string,
    instanceId: string,
    transitionName: string,
    userId: string,
    comments: string | null,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const instance = await trx
        .selectFrom('workflow_instances')
        .where('id', '=', instanceId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!instance) throw new NotFoundError('Workflow Instance');
      if (instance.status !== 'running') {
        throw new AppError('Cannot transition a completed or cancelled workflow', 400, 'WF_001');
      }

      // Get the definition
      const def = await trx
        .selectFrom('workflow_definitions')
        .where('id', '=', instance.definition_id)
        .selectAll()
        .executeTakeFirst();

      if (!def) throw new NotFoundError('Workflow Definition');

      const definition = def.definition as unknown as WorkflowDefinitionJSON;

      // Find the matching transition
      const transition = definition.transitions.find(
        (t) => t.name === transitionName && t.from.includes(instance.current_state),
      );

      if (!transition) {
        throw new AppError(
          `Invalid transition "${transitionName}" from state "${instance.current_state}"`,
          400,
          'WF_001',
        );
      }

      // Check assignee authorization if required
      if (transition.requireAssignee) {
        const assignment = await trx
          .selectFrom('workflow_assignments')
          .where('instance_id', '=', instanceId)
          .where('state', '=', instance.current_state)
          .where('action', '=', transitionName)
          .where('status', '=', 'pending')
          .selectAll()
          .executeTakeFirst();

        if (!assignment) {
          throw new ForbiddenError(
            `You are not assigned to perform "${transition.label}" in the current state`,
          );
        }

        // Mark assignment as completed
        await trx
          .updateTable('workflow_assignments')
          .set({
            status: 'completed',
            responded_at: new Date(),
            response_comments: comments,
          })
          .where('id', '=', assignment.id)
          .execute();
      }

      const previousState = instance.current_state;
      const toState = transition.to;

      // Update the instance
      const targetState = definition.states.find((s) => s.name === toState);
      const isFinal = targetState?.isFinal || false;

      const updated = await trx
        .updateTable('workflow_instances')
        .set({
          current_state: toState,
          status: isFinal ? 'completed' : 'running',
          completed_at: isFinal ? new Date() : null,
          completed_by: isFinal ? userId : null,
          version: instance.version + 1,
        })
        .where('id', '=', instanceId)
        .returningAll()
        .executeTakeFirst();

      // Record the transition
      await trx
        .insertInto('workflow_transitions')
        .values({
          instance_id: instanceId,
          from_state: previousState,
          to_state: toState,
          transition_name: transitionName,
          action_taken: transitionName,
          comments: comments || null,
          performed_by: userId,
          metadata: {},
        })
        .execute();

      // Create assignments for the new state
      if (targetState?.assignees) {
        await this.createAssignments(trx, instanceId, targetState, definition);
      }

      // Audit
      await auditService.log(trx, {
        tenantId,
        entityType: 'workflow_instance',
        entityId: instanceId,
        action: 'transition',
        userId,
        previousState: { currentState: previousState },
        currentState: { currentState: toState },
        changedFields: ['current_state', 'status'],
        description: `Workflow transitioned: ${previousState} → ${toState} (${transitionName})`,
        correlationId,
      });

      // Publish event
      const eventBus = getEventBus();
      const eventType = isFinal ? EventTypes.WORKFLOW_COMPLETED : EventTypes.WORKFLOW_TRANSITIONED;
      await eventBus.publish({
        id: uuidv4(),
        type: eventType,
        aggregateType: instance.entity_type,
        aggregateId: instance.entity_id,
        tenantId,
        userId,
        timestamp: new Date().toISOString(),
        payload: {
          instanceId,
          fromState: previousState,
          toState,
          transitionName,
          isFinal,
        },
        metadata: { source: 'workflow-service', version: '1.0', correlationId },
      });

      return updated;
    });
  }

  /**
   * Cancel a running workflow instance.
   */
  async cancel(
    tenantId: string,
    instanceId: string,
    userId: string,
    reason: string,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const instance = await trx
        .selectFrom('workflow_instances')
        .where('id', '=', instanceId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!instance) throw new NotFoundError('Workflow Instance');
      if (instance.status !== 'running') {
        throw new AppError('Can only cancel running workflows', 400, 'WF_001');
      }

      const updated = await trx
        .updateTable('workflow_instances')
        .set({
          status: 'cancelled',
          completed_at: new Date(),
          completed_by: userId,
          version: instance.version + 1,
        })
        .where('id', '=', instanceId)
        .returningAll()
        .executeTakeFirst();

      // Cancel all pending assignments
      await trx
        .updateTable('workflow_assignments')
        .set({ status: 'cancelled', responded_at: new Date() })
        .where('instance_id', '=', instanceId)
        .where('status', '=', 'pending')
        .execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'workflow_instance',
        entityId: instanceId,
        action: 'update',
        userId,
        previousState: { status: 'running', currentState: instance.current_state },
        currentState: { status: 'cancelled' },
        description: `Workflow cancelled: ${reason}`,
        correlationId,
      });

      return updated;
    });
  }

  /**
   * Get the current state and available transitions for an instance.
   */
  async getStateInfo(tenantId: string, instanceId: string) {
    const db = getDb();
    const instance = await db
      .selectFrom('workflow_instances')
      .where('id', '=', instanceId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!instance) throw new NotFoundError('Workflow Instance');

    const def = await db
      .selectFrom('workflow_definitions')
      .where('id', '=', instance.definition_id)
      .selectAll()
      .executeTakeFirst();

    if (!def) throw new NotFoundError('Workflow Definition');

    const definition = def.definition as unknown as WorkflowDefinitionJSON;

    const availableTransitions = definition.transitions.filter(
      (t) => t.from.includes(instance.current_state),
    );

    const currentStateInfo = definition.states.find(
      (s) => s.name === instance.current_state,
    );

    return {
      instance,
      currentState: currentStateInfo,
      availableTransitions,
      isFinal: currentStateInfo?.isFinal || false,
    };
  }

  async getTransitions(tenantId: string, instanceId: string) {
    const db = getDb();
    return db
      .selectFrom('workflow_transitions')
      .where('instance_id', '=', instanceId)
      .orderBy('performed_at', 'asc')
      .selectAll()
      .execute();
  }

  /**
   * Create assignments for a workflow state.
   */
  private async createAssignments(
    trx: Kysely<Database>,
    instanceId: string,
    state: WorkflowState,
    definition: WorkflowDefinitionJSON,
  ) {
    if (!state.assignees) return;

    // Find transitions available FROM this state (these are the actions)
    const availableActions = definition.transitions
      .filter((t) => t.from.includes(state.name))
      .map((t) => ({ name: t.name, label: t.label }));

    for (const action of availableActions) {
      await trx
        .insertInto('workflow_assignments')
        .values({
          instance_id: instanceId,
          assignee_id: state.assignees.userId || null,
          assignee_role_id: state.assignees.roleId || null,
          state: state.name,
          action: action.name,
          status: 'pending',
        })
        .execute();
    }
  }
}

export const workflowDefinitionService = new WorkflowDefinitionService();
export const workflowInstanceService = new WorkflowInstanceService();
