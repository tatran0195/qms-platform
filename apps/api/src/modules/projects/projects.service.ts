// Project Service — full CRUD with Kysely, optimistic locking, audit in transaction
import type { Kysely } from 'kysely';
import { getDb } from '../../infrastructure/database/db.js';
import { auditService } from '../audit/audit.service.js';
import type { Database } from '../../infrastructure/database/types.js';
import { AppError, ConcurrencyError, NotFoundError } from '../../shared/middleware/error.middleware.js';

export interface CreateProjectInput {
  projectTypeId?: string;
  name: string;
  description?: string;
  customerName?: string;
  customerProjectRef?: string;
  priority?: 'low' | 'medium' | 'high' | 'critical';
  projectManagerId?: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  currency?: string;
  isHqProject?: boolean;
  tags?: string[];
}

export interface UpdateProjectInput {
  name?: string;
  description?: string;
  status?: string;
  priority?: string;
  projectManagerId?: string;
  startDate?: string;
  endDate?: string;
  budget?: number;
  customerName?: string;
}

export class ProjectService {
  async create(
    tenantId: string,
    userId: string,
    input: CreateProjectInput,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const projectNumber = await this.generateProjectNumber(trx, tenantId);

      const project = await trx
        .insertInto('projects')
        .values({
          tenant_id: tenantId,
          project_type_id: input.projectTypeId || null,
          project_number: projectNumber,
          name: input.name,
          description: input.description || null,
          customer_name: input.customerName || null,
          customer_project_ref: input.customerProjectRef || null,
          status: 'planning',
          priority: input.priority || null,
          project_manager_id: input.projectManagerId || null,
          start_date: input.startDate || null,
          end_date: input.endDate || null,
          budget: input.budget || null,
          currency: input.currency || 'USD',
          is_hq_project: input.isHqProject || false,
          tags: input.tags || [],
          metadata: {},
          version: 1,
          created_by: userId,
          updated_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      if (!project) throw new AppError('Failed to create project', 500);

      await auditService.log(trx, {
        tenantId,
        entityType: 'project',
        entityId: project.id,
        action: 'create',
        userId,
        currentState: { projectNumber, name: project.name, status: 'planning' },
        description: `Project ${projectNumber} created`,
        correlationId,
      });

      return project;
    });
  }

  async findById(tenantId: string, projectId: string) {
    const db = getDb();
    const project = await db
      .selectFrom('projects')
      .where('id', '=', projectId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!project) throw new NotFoundError('Project');
    return project;
  }

  async list(tenantId: string, filters: { status?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('projects')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    if (filters.status) {
      query = query.where('status', '=', filters.status);
    }

    const data = await query.selectAll().execute();

    let countQuery = db
      .selectFrom('projects')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.status) {
      countQuery = countQuery.where('status', '=', filters.status);
    }

    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async update(
    tenantId: string,
    projectId: string,
    userId: string,
    input: UpdateProjectInput,
    expectedVersion: number,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const previous = await trx
        .selectFrom('projects')
        .where('id', '=', projectId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!previous) throw new NotFoundError('Project');
      if (previous.version !== expectedVersion) {
        throw new ConcurrencyError(
          `Project was modified by another user. Expected version ${expectedVersion}, current is ${previous.version}.`,
        );
      }

      const updated = await trx
        .updateTable('projects')
        .set({
          name: input.name || previous.name,
          description: input.description !== undefined ? input.description : previous.description,
          status: input.status || previous.status,
          priority: input.priority || previous.priority,
          project_manager_id: input.projectManagerId || previous.project_manager_id,
          updated_by: userId,
          version: expectedVersion + 1,
        })
        .where('id', '=', projectId)
        .where('version', '=', expectedVersion)
        .returningAll()
        .executeTakeFirst();

      if (!updated) throw new ConcurrencyError('Concurrent modification detected.');

      const changedFields = Object.keys(input).filter(
        (key) => JSON.stringify((previous as any)[key]) !== JSON.stringify((updated as any)[key]),
      );

      await auditService.log(trx, {
        tenantId,
        entityType: 'project',
        entityId: projectId,
        action: 'update',
        userId,
        previousState: { name: previous.name, status: previous.status, version: previous.version },
        currentState: { name: updated.name, status: updated.status, version: updated.version },
        changedFields,
        description: `Project ${previous.project_number} updated`,
        correlationId,
      });

      return updated;
    });
  }

  async addMember(
    tenantId: string,
    projectId: string,
    userId: string,
    memberUserId: string,
    role: string,
    allocationPct: number | null,
    correlationId: string,
  ) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const project = await trx
        .selectFrom('projects')
        .where('id', '=', projectId)
        .where('tenant_id', '=', tenantId)
        .select(['id', 'project_number'])
        .executeTakeFirst();
      if (!project) throw new NotFoundError('Project');

      const member = await trx
        .insertInto('project_members')
        .values({
          project_id: projectId,
          user_id: memberUserId,
          role,
          allocation_pct: allocationPct,
        })
        .returningAll()
        .executeTakeFirst();

      await auditService.log(trx, {
        tenantId,
        entityType: 'project',
        entityId: projectId,
        action: 'assign',
        userId,
        currentState: { memberId: member?.id, memberUserId, role, allocationPct },
        description: `Member added to project ${project.project_number}`,
        correlationId,
      });

      return member;
    });
  }

  async delete(tenantId: string, projectId: string, userId: string, correlationId: string) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const project = await trx
        .selectFrom('projects')
        .where('id', '=', projectId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!project) throw new NotFoundError('Project');

      await trx.deleteFrom('projects').where('id', '=', projectId).execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'project',
        entityId: projectId,
        action: 'delete',
        userId,
        previousState: { name: project.name, projectNumber: project.project_number },
        description: `Project ${project.project_number} deleted`,
        correlationId,
      });
    });
  }

  private async generateProjectNumber(
    trx: Kysely<Database>,
    tenantId: string,
  ): Promise<string> {
    const sequenceKey = 'PRJ';
    const prefix = 'PRJ';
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

export const projectService = new ProjectService();
