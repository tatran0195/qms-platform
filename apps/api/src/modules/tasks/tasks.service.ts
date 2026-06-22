// Task Service — full CRUD with Kysely, optimistic locking, audit in transaction
import type { Kysely } from 'kysely';
import { getDb } from '../../infrastructure/database/db.js';
import { auditService } from '../audit/audit.service.js';
import type { Database } from '../../infrastructure/database/types.js';
import { AppError, ConcurrencyError, NotFoundError } from '../../shared/middleware/error.middleware.js';

export interface CreateTaskInput {
  projectId?: string;
  milestoneId?: string;
  parentTaskId?: string;
  title: string;
  description?: string;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  taskType?: 'cae_analysis' | 'design' | 'review' | 'testing' | 'documentation' | 'meeting' | 'other';
  assigneeId?: string;
  reporterId?: string;
  estimatedHours?: number;
  startDate?: string;
  dueDate?: string;
  tags?: string[];
}

export interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: string;
  priority?: string;
  assigneeId?: string;
  estimatedHours?: number;
  actualHours?: number;
  dueDate?: string;
}

export class TaskService {
  async create(
    tenantId: string,
    userId: string,
    input: CreateTaskInput,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const taskNumber = await this.generateTaskNumber(trx, tenantId);

      const task = await trx
        .insertInto('tasks')
        .values({
          tenant_id: tenantId,
          project_id: input.projectId || null,
          milestone_id: input.milestoneId || null,
          parent_task_id: input.parentTaskId || null,
          task_number: taskNumber,
          title: input.title,
          description: input.description || null,
          status: 'todo',
          priority: input.priority || null,
          task_type: input.taskType || null,
          assignee_id: input.assigneeId || null,
          reporter_id: input.reporterId || userId,
          estimated_hours: input.estimatedHours || null,
          start_date: input.startDate || null,
          due_date: input.dueDate || null,
          tags: input.tags || [],
          metadata: {},
          version: 1,
          created_by: userId,
          updated_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      if (!task) throw new AppError('Failed to create task', 500);

      await auditService.log(trx, {
        tenantId,
        entityType: 'task',
        entityId: task.id,
        action: 'create',
        userId,
        currentState: { taskNumber, title: task.title, status: 'todo' },
        description: `Task ${taskNumber} created`,
        correlationId,
      });

      return task;
    });
  }

  async findById(tenantId: string, taskId: string) {
    const db = getDb();
    const task = await db
      .selectFrom('tasks')
      .where('id', '=', taskId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!task) throw new NotFoundError('Task');
    return task;
  }

  async list(tenantId: string, filters: { projectId?: string; status?: string; assigneeId?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('tasks')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    let countQuery = db
      .selectFrom('tasks')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.projectId) {
      query = query.where('project_id', '=', filters.projectId);
      countQuery = countQuery.where('project_id', '=', filters.projectId);
    }
    if (filters.status) {
      query = query.where('status', '=', filters.status);
      countQuery = countQuery.where('status', '=', filters.status);
    }
    if (filters.assigneeId) {
      query = query.where('assignee_id', '=', filters.assigneeId);
      countQuery = countQuery.where('assignee_id', '=', filters.assigneeId);
    }

    const data = await query.selectAll().execute();
    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async update(
    tenantId: string,
    taskId: string,
    userId: string,
    input: UpdateTaskInput,
    expectedVersion: number,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const previous = await trx
        .selectFrom('tasks')
        .where('id', '=', taskId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!previous) throw new NotFoundError('Task');
      if (previous.version !== expectedVersion) {
        throw new ConcurrencyError('Task was modified by another user.');
      }

      const updated = await trx
        .updateTable('tasks')
        .set({
          title: input.title || previous.title,
          description: input.description !== undefined ? input.description : previous.description,
          status: input.status || previous.status,
          priority: input.priority || previous.priority,
          assignee_id: input.assigneeId !== undefined ? input.assigneeId : previous.assignee_id,
          estimated_hours: input.estimatedHours !== undefined ? input.estimatedHours : previous.estimated_hours,
          actual_hours: input.actualHours !== undefined ? input.actualHours : previous.actual_hours,
          due_date: input.dueDate !== undefined ? input.dueDate : previous.due_date,
          updated_by: userId,
          version: expectedVersion + 1,
        })
        .where('id', '=', taskId)
        .where('version', '=', expectedVersion)
        .returningAll()
        .executeTakeFirst();

      if (!updated) throw new ConcurrencyError('Concurrent modification detected.');

      const changedFields = Object.keys(input).filter(
        (key) => JSON.stringify((previous as any)[key]) !== JSON.stringify((updated as any)[key]),
      );

      const action = input.status && input.status !== previous.status ? 'transition' : 'update';

      await auditService.log(trx, {
        tenantId,
        entityType: 'task',
        entityId: taskId,
        action,
        userId,
        previousState: { title: previous.title, status: previous.status },
        currentState: { title: updated.title, status: updated.status },
        changedFields,
        description: `Task ${previous.task_number} ${action === 'transition' ? `transitioned to ${input.status}` : 'updated'}`,
        correlationId,
      });

      return updated;
    });
  }

  async addComment(
    tenantId: string,
    taskId: string,
    userId: string,
    content: string,
    commentType: string,
    correlationId: string,
  ) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const task = await trx
        .selectFrom('tasks')
        .where('id', '=', taskId)
        .where('tenant_id', '=', tenantId)
        .select(['id', 'task_number'])
        .executeTakeFirst();
      if (!task) throw new NotFoundError('Task');

      const comment = await trx
        .insertInto('task_comments')
        .values({
          task_id: taskId,
          content,
          comment_type: commentType || null,
          created_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      await auditService.log(trx, {
        tenantId,
        entityType: 'task',
        entityId: taskId,
        action: 'comment',
        userId,
        currentState: { commentId: comment?.id },
        description: `Comment added to task ${task.task_number}`,
        correlationId,
      });

      return comment;
    });
  }

  async logTime(
    tenantId: string,
    taskId: string,
    userId: string,
    workDate: string,
    hours: number,
    description: string | null,
    correlationId: string,
  ) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const task = await trx
        .selectFrom('tasks')
        .where('id', '=', taskId)
        .where('tenant_id', '=', tenantId)
        .select(['id', 'task_number'])
        .executeTakeFirst();
      if (!task) throw new NotFoundError('Task');

      const entry = await trx
        .insertInto('task_time_entries')
        .values({
          task_id: taskId,
          user_id: userId,
          work_date: workDate,
          hours,
          description: description || null,
        })
        .returningAll()
        .executeTakeFirst();

      await auditService.log(trx, {
        tenantId,
        entityType: 'task',
        entityId: taskId,
        action: 'update',
        userId,
        currentState: { timeEntryId: entry?.id, hours, workDate },
        description: `Time logged on task ${task.task_number}: ${hours}h`,
        correlationId,
      });

      return entry;
    });
  }

  async delete(tenantId: string, taskId: string, userId: string, correlationId: string) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const task = await trx
        .selectFrom('tasks')
        .where('id', '=', taskId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!task) throw new NotFoundError('Task');

      await trx.deleteFrom('tasks').where('id', '=', taskId).execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'task',
        entityId: taskId,
        action: 'delete',
        userId,
        previousState: { title: task.title, taskNumber: task.task_number },
        description: `Task ${task.task_number} deleted`,
        correlationId,
      });
    });
  }

  private async generateTaskNumber(
    trx: Kysely<Database>,
    tenantId: string,
  ): Promise<string> {
    const sequenceKey = 'TSK';
    const prefix = 'TSK';
    const year = new Date().getFullYear();

    const result = await trx
      .insertInto('number_sequences')
      .values({ tenant_id: tenantId, sequence_key: sequenceKey, prefix, current_val: 1 })
      .onConflict((oc) => oc.columns(['tenant_id', 'sequence_key']).doUpdateSet({
        current_val: (eb) => eb('number_sequences.current_val', '+', 1),
      }))
      .returning('current_val')
      .executeTakeFirst();

    const seq = result?.current_val || 1;
    return `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
  }
}

export const taskService = new TaskService();
