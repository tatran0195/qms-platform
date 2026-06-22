// Training & Competency Service — full CRUD with Kysely, optimistic locking, audit in transaction
import type { Kysely } from 'kysely';
import { getDb } from '../../infrastructure/database/db.js';
import { auditService } from '../audit/audit.service.js';
import type { Database } from '../../infrastructure/database/types.js';
import { AppError, ConcurrencyError, NotFoundError } from '../../shared/middleware/error.middleware.js';

// ─── Training Programs ───────────────────────────────────────────────

export interface CreateTrainingProgramInput {
  name: string;
  code: string;
  description?: string;
  category?: string;
  targetRoles?: string[];
  competencyIds?: string[];
  durationHours?: number;
  isMandatory?: boolean;
  recurrenceMonths?: number;
}

export interface UpdateTrainingProgramInput {
  name?: string;
  description?: string;
  status?: string;
  isMandatory?: boolean;
  recurrenceMonths?: number;
}

export class TrainingProgramService {
  async create(
    tenantId: string,
    userId: string,
    input: CreateTrainingProgramInput,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const program = await trx
        .insertInto('training_programs')
        .values({
          tenant_id: tenantId,
          name: input.name,
          code: input.code,
          description: input.description || null,
          category: input.category || null,
          target_roles: input.targetRoles || null,
          competency_ids: input.competencyIds || [],
          duration_hours: input.durationHours || null,
          is_mandatory: input.isMandatory || false,
          recurrence_months: input.recurrenceMonths || null,
          status: 'draft',
          version: 1,
          created_by: userId,
          updated_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      if (!program) throw new AppError('Failed to create training program', 500);

      await auditService.log(trx, {
        tenantId,
        entityType: 'training_program',
        entityId: program.id,
        action: 'create',
        userId,
        currentState: { code: input.code, name: program.name, status: 'draft' },
        description: `Training program ${input.code} created`,
        correlationId,
      });

      return program;
    });
  }

  async findById(tenantId: string, programId: string) {
    const db = getDb();
    const program = await db
      .selectFrom('training_programs')
      .where('id', '=', programId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!program) throw new NotFoundError('Training Program');
    return program;
  }

  async list(tenantId: string, filters: { status?: string; category?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('training_programs')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    let countQuery = db
      .selectFrom('training_programs')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.status) {
      query = query.where('status', '=', filters.status);
      countQuery = countQuery.where('status', '=', filters.status);
    }
    if (filters.category) {
      query = query.where('category', '=', filters.category);
      countQuery = countQuery.where('category', '=', filters.category);
    }

    const data = await query.selectAll().execute();
    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async update(
    tenantId: string,
    programId: string,
    userId: string,
    input: UpdateTrainingProgramInput,
    expectedVersion: number,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const previous = await trx
        .selectFrom('training_programs')
        .where('id', '=', programId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!previous) throw new NotFoundError('Training Program');
      if (previous.version !== expectedVersion) {
        throw new ConcurrencyError('Training program was modified by another user.');
      }

      const updated = await trx
        .updateTable('training_programs')
        .set({
          name: input.name || previous.name,
          description: input.description !== undefined ? input.description : previous.description,
          status: input.status || previous.status,
          is_mandatory: input.isMandatory !== undefined ? input.isMandatory : previous.is_mandatory,
          recurrence_months: input.recurrenceMonths !== undefined ? input.recurrenceMonths : previous.recurrence_months,
          updated_by: userId,
          version: expectedVersion + 1,
        })
        .where('id', '=', programId)
        .where('version', '=', expectedVersion)
        .returningAll()
        .executeTakeFirst();

      if (!updated) throw new ConcurrencyError('Concurrent modification detected.');

      await auditService.log(trx, {
        tenantId,
        entityType: 'training_program',
        entityId: programId,
        action: 'update',
        userId,
        previousState: { name: previous.name, status: previous.status },
        currentState: { name: updated.name, status: updated.status },
        changedFields: Object.keys(input),
        description: `Training program ${previous.code} updated`,
        correlationId,
      });

      return updated;
    });
  }

  async delete(tenantId: string, programId: string, userId: string, correlationId: string) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const program = await trx
        .selectFrom('training_programs')
        .where('id', '=', programId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!program) throw new NotFoundError('Training Program');

      await trx.deleteFrom('training_programs').where('id', '=', programId).execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'training_program',
        entityId: programId,
        action: 'delete',
        userId,
        previousState: { name: program.name, code: program.code },
        description: `Training program ${program.code} deleted`,
        correlationId,
      });
    });
  }
}

// ─── Training Records ────────────────────────────────────────────────

export interface CreateTrainingRecordInput {
  userId: string;
  programId?: string;
  moduleId?: string;
  status?: string;
  score?: number;
  passed?: boolean;
  trainerId?: string;
  notes?: string;
}

export class TrainingRecordService {
  async create(
    tenantId: string,
    createdBy: string,
    input: CreateTrainingRecordInput,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const record = await trx
        .insertInto('training_records')
        .values({
          tenant_id: tenantId,
          user_id: input.userId,
          program_id: input.programId || null,
          module_id: input.moduleId || null,
          status: input.status || 'not_started',
          score: input.score || null,
          passed: input.passed || null,
          trainer_id: input.trainerId || null,
          notes: input.notes || null,
        })
        .returningAll()
        .executeTakeFirst();

      if (!record) throw new AppError('Failed to create training record', 500);

      await auditService.log(trx, {
        tenantId,
        entityType: 'training_record',
        entityId: record.id,
        action: 'create',
        userId: createdBy,
        currentState: { userId: input.userId, programId: input.programId, status: record.status },
        description: `Training record created for user ${input.userId}`,
        correlationId,
      });

      return record;
    });
  }

  async complete(
    tenantId: string,
    recordId: string,
    userId: string,
    score: number,
    passed: boolean,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const record = await trx
        .updateTable('training_records')
        .set({
          status: 'completed',
          score,
          passed,
          completed_at: new Date(),
        })
        .where('id', '=', recordId)
        .where('tenant_id', '=', tenantId)
        .returningAll()
        .executeTakeFirst();

      if (!record) throw new NotFoundError('Training Record');

      await auditService.log(trx, {
        tenantId,
        entityType: 'training_record',
        entityId: recordId,
        action: 'update',
        userId,
        currentState: { status: 'completed', score, passed },
        description: `Training record ${recordId} completed with score ${score}`,
        correlationId,
      });

      return record;
    });
  }

  async list(tenantId: string, filters: { userId?: string; programId?: string; status?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('training_records')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    let countQuery = db
      .selectFrom('training_records')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.userId) {
      query = query.where('user_id', '=', filters.userId);
      countQuery = countQuery.where('user_id', '=', filters.userId);
    }
    if (filters.programId) {
      query = query.where('program_id', '=', filters.programId);
      countQuery = countQuery.where('program_id', '=', filters.programId);
    }
    if (filters.status) {
      query = query.where('status', '=', filters.status);
      countQuery = countQuery.where('status', '=', filters.status);
    }

    const data = await query.selectAll().execute();
    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }
}

// ─── User Competencies ───────────────────────────────────────────────

export interface CreateUserCompetencyInput {
  userId: string;
  competencyId: string;
  currentLevel?: number;
  status?: string;
}

export class UserCompetencyService {
  async create(
    tenantId: string,
    createdBy: string,
    input: CreateUserCompetencyInput,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const uc = await trx
        .insertInto('user_competencies')
        .values({
          tenant_id: tenantId,
          user_id: input.userId,
          competency_id: input.competencyId,
          current_level: input.currentLevel || null,
          status: input.status || 'active',
        })
        .returningAll()
        .executeTakeFirst();

      if (!uc) throw new AppError('Failed to create user competency', 500);

      await auditService.log(trx, {
        tenantId,
        entityType: 'user_competency',
        entityId: uc.id,
        action: 'create',
        userId: createdBy,
        currentState: { userId: input.userId, competencyId: input.competencyId, level: input.currentLevel },
        description: `Competency ${input.competencyId} assigned to user ${input.userId}`,
        correlationId,
      });

      return uc;
    });
  }

  async validate(
    tenantId: string,
    competencyId: string,
    validatedBy: string,
    level: number,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const uc = await trx
        .updateTable('user_competencies')
        .set({
          current_level: level,
          validated_by: validatedBy,
          validated_at: new Date(),
          status: 'validated',
        })
        .where('id', '=', competencyId)
        .where('tenant_id', '=', tenantId)
        .returningAll()
        .executeTakeFirst();

      if (!uc) throw new NotFoundError('User Competency');

      await auditService.log(trx, {
        tenantId,
        entityType: 'user_competency',
        entityId: competencyId,
        action: 'approve',
        userId: validatedBy,
        currentState: { level, validatedBy, status: 'validated' },
        description: `User competency ${competencyId} validated at level ${level}`,
        correlationId,
      });

      return uc;
    });
  }

  async list(tenantId: string, filters: { userId?: string; competencyId?: string; status?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('user_competencies')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    let countQuery = db
      .selectFrom('user_competencies')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.userId) {
      query = query.where('user_id', '=', filters.userId);
      countQuery = countQuery.where('user_id', '=', filters.userId);
    }
    if (filters.competencyId) {
      query = query.where('competency_id', '=', filters.competencyId);
      countQuery = countQuery.where('competency_id', '=', filters.competencyId);
    }
    if (filters.status) {
      query = query.where('status', '=', filters.status);
      countQuery = countQuery.where('status', '=', filters.status);
    }

    const data = await query.selectAll().execute();
    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }
}

export const trainingProgramService = new TrainingProgramService();
export const trainingRecordService = new TrainingRecordService();
export const userCompetencyService = new UserCompetencyService();
