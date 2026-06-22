// Quality Service — CAPA and NCR management with Kysely, optimistic locking, audit in transaction
import type { Kysely } from 'kysely';
import { getDb } from '../../infrastructure/database/db.js';
import { auditService } from '../audit/audit.service.js';
import type { Database } from '../../infrastructure/database/types.js';
import { AppError, ConcurrencyError, NotFoundError } from '../../shared/middleware/error.middleware.js';

// ─── CAPA ────────────────────────────────────────────────────────────

export interface CreateCAPAInput {
  title: string;
  description: string;
  capaType: 'corrective' | 'preventive';
  source?: 'audit' | 'customer_complaint' | 'internal_review' | 'process_deviation' | 'management_review' | 'other';
  severity?: 'minor' | 'major' | 'critical';
  priority?: 'low' | 'medium' | 'high' | 'critical';
  projectId?: string;
  ownerId?: string;
  targetDate?: string;
  tags?: string[];
}

export interface UpdateCAPAInput {
  title?: string;
  description?: string;
  status?: string;
  rootCause?: string;
  containmentAction?: string;
  correctiveAction?: string;
  preventiveAction?: string;
  effectivenessResult?: string;
}

export interface CreateCAPAActionInput {
  actionType: 'correction' | 'corrective' | 'preventive';
  description: string;
  assignedTo?: string;
  dueDate?: string;
}

export class CAPAService {
  async create(
    tenantId: string,
    userId: string,
    input: CreateCAPAInput,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const capaNumber = await this.generateNumber(trx, tenantId, 'CAPA');

      const capa = await trx
        .insertInto('capas')
        .values({
          tenant_id: tenantId,
          capa_number: capaNumber,
          title: input.title,
          description: input.description,
          capa_type: input.capaType,
          source: input.source || null,
          status: 'open',
          severity: input.severity || null,
          priority: input.priority || null,
          project_id: input.projectId || null,
          owner_id: input.ownerId || userId,
          target_date: input.targetDate || null,
          tags: input.tags || [],
          version: 1,
          created_by: userId,
          updated_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      if (!capa) throw new AppError('Failed to create CAPA', 500);

      await auditService.log(trx, {
        tenantId,
        entityType: 'capa',
        entityId: capa.id,
        action: 'create',
        userId,
        currentState: { capaNumber, title: capa.title, status: 'open' },
        description: `CAPA ${capaNumber} created`,
        correlationId,
      });

      return capa;
    });
  }

  async findById(tenantId: string, capaId: string) {
    const db = getDb();
    const capa = await db
      .selectFrom('capas')
      .where('id', '=', capaId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!capa) throw new NotFoundError('CAPA');
    return capa;
  }

  async list(tenantId: string, filters: { status?: string; capaType?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('capas')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    let countQuery = db
      .selectFrom('capas')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.status) {
      query = query.where('status', '=', filters.status);
      countQuery = countQuery.where('status', '=', filters.status);
    }
    if (filters.capaType) {
      query = query.where('capa_type', '=', filters.capaType);
      countQuery = countQuery.where('capa_type', '=', filters.capaType);
    }

    const data = await query.selectAll().execute();
    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async update(
    tenantId: string,
    capaId: string,
    userId: string,
    input: UpdateCAPAInput,
    expectedVersion: number,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const previous = await trx
        .selectFrom('capas')
        .where('id', '=', capaId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!previous) throw new NotFoundError('CAPA');
      if (previous.version !== expectedVersion) {
        throw new ConcurrencyError('CAPA was modified by another user.');
      }

      const updated = await trx
        .updateTable('capas')
        .set({
          title: input.title || previous.title,
          description: input.description !== undefined ? input.description : previous.description,
          status: input.status || previous.status,
          root_cause: input.rootCause !== undefined ? input.rootCause : previous.root_cause,
          containment_action: input.containmentAction !== undefined ? input.containmentAction : previous.containment_action,
          corrective_action: input.correctiveAction !== undefined ? input.correctiveAction : previous.corrective_action,
          preventive_action: input.preventiveAction !== undefined ? input.preventiveAction : previous.preventive_action,
          effectiveness_result: input.effectivenessResult !== undefined ? input.effectivenessResult : previous.effectiveness_result,
          updated_by: userId,
          version: expectedVersion + 1,
        })
        .where('id', '=', capaId)
        .where('version', '=', expectedVersion)
        .returningAll()
        .executeTakeFirst();

      if (!updated) throw new ConcurrencyError('Concurrent modification detected.');

      const action = input.status && input.status !== previous.status ? 'transition' : 'update';

      await auditService.log(trx, {
        tenantId,
        entityType: 'capa',
        entityId: capaId,
        action,
        userId,
        previousState: { status: previous.status, title: previous.title },
        currentState: { status: updated.status, title: updated.title },
        changedFields: Object.keys(input),
        description: `CAPA ${previous.capa_number} ${action === 'transition' ? `transitioned to ${input.status}` : 'updated'}`,
        correlationId,
      });

      return updated;
    });
  }

  async addAction(
    tenantId: string,
    capaId: string,
    userId: string,
    input: CreateCAPAActionInput,
    correlationId: string,
  ) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const capa = await trx
        .selectFrom('capas')
        .where('id', '=', capaId)
        .where('tenant_id', '=', tenantId)
        .select(['id', 'capa_number'])
        .executeTakeFirst();
      if (!capa) throw new NotFoundError('CAPA');

      const action = await trx
        .insertInto('capa_actions')
        .values({
          capa_id: capaId,
          action_type: input.actionType,
          description: input.description,
          assigned_to: input.assignedTo || null,
          due_date: input.dueDate || null,
          status: 'planned',
        })
        .returningAll()
        .executeTakeFirst();

      await auditService.log(trx, {
        tenantId,
        entityType: 'capa',
        entityId: capaId,
        action: 'update',
        userId,
        currentState: { actionId: action?.id, actionType: input.actionType },
        description: `Action added to CAPA ${capa.capa_number}`,
        correlationId,
      });

      return action;
    });
  }

  async delete(tenantId: string, capaId: string, userId: string, correlationId: string) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const capa = await trx
        .selectFrom('capas')
        .where('id', '=', capaId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!capa) throw new NotFoundError('CAPA');

      await trx.deleteFrom('capas').where('id', '=', capaId).execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'capa',
        entityId: capaId,
        action: 'delete',
        userId,
        previousState: { title: capa.title, capaNumber: capa.capa_number },
        description: `CAPA ${capa.capa_number} deleted`,
        correlationId,
      });
    });
  }

  private async generateNumber(
    trx: Kysely<Database>,
    tenantId: string,
    prefix: string,
  ): Promise<string> {
    const sequenceKey = prefix;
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

// ─── NCR ─────────────────────────────────────────────────────────────

export interface CreateNCRInput {
  title: string;
  description: string;
  ncrType: 'product' | 'process' | 'system' | 'supplier';
  severity?: 'minor' | 'major' | 'critical';
  projectId?: string;
  documentId?: string;
  detectedBy?: string;
  ownerId?: string;
  detectionDate: string;
  targetResolution?: string;
  tags?: string[];
}

export interface UpdateNCRInput {
  title?: string;
  description?: string;
  status?: string;
  disposition?: string;
  targetResolution?: string;
}

export class NCRService {
  async create(
    tenantId: string,
    userId: string,
    input: CreateNCRInput,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const ncrNumber = await this.generateNCRNumber(trx, tenantId);

      const ncr = await trx
        .insertInto('non_conformances')
        .values({
          tenant_id: tenantId,
          ncr_number: ncrNumber,
          title: input.title,
          description: input.description,
          ncr_type: input.ncrType,
          status: 'identified',
          severity: input.severity || null,
          project_id: input.projectId || null,
          document_id: input.documentId || null,
          detected_by: input.detectedBy || userId,
          owner_id: input.ownerId || userId,
          detection_date: input.detectionDate,
          target_resolution: input.targetResolution || null,
          tags: input.tags || [],
          version: 1,
          created_by: userId,
          updated_by: userId,
        })
        .returningAll()
        .executeTakeFirst();

      if (!ncr) throw new AppError('Failed to create NCR', 500);

      await auditService.log(trx, {
        tenantId,
        entityType: 'non_conformance',
        entityId: ncr.id,
        action: 'create',
        userId,
        currentState: { ncrNumber, title: ncr.title, status: 'identified' },
        description: `NCR ${ncrNumber} created`,
        correlationId,
      });

      return ncr;
    });
  }

  async findById(tenantId: string, ncrId: string) {
    const db = getDb();
    const ncr = await db
      .selectFrom('non_conformances')
      .where('id', '=', ncrId)
      .where('tenant_id', '=', tenantId)
      .selectAll()
      .executeTakeFirst();

    if (!ncr) throw new NotFoundError('Non-Conformance');
    return ncr;
  }

  async list(tenantId: string, filters: { status?: string; ncrType?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = db
      .selectFrom('non_conformances')
      .where('tenant_id', '=', tenantId)
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    let countQuery = db
      .selectFrom('non_conformances')
      .where('tenant_id', '=', tenantId)
      .select((eb) => eb.fn.countAll<number>().as('total'));

    if (filters.status) {
      query = query.where('status', '=', filters.status);
      countQuery = countQuery.where('status', '=', filters.status);
    }
    if (filters.ncrType) {
      query = query.where('ncr_type', '=', filters.ncrType);
      countQuery = countQuery.where('ncr_type', '=', filters.ncrType);
    }

    const data = await query.selectAll().execute();
    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return { data, meta: { total, page, pageSize, totalPages: Math.ceil(total / pageSize) } };
  }

  async update(
    tenantId: string,
    ncrId: string,
    userId: string,
    input: UpdateNCRInput,
    expectedVersion: number,
    correlationId: string,
  ) {
    const db = getDb();

    return db.transaction().execute(async (trx) => {
      const previous = await trx
        .selectFrom('non_conformances')
        .where('id', '=', ncrId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!previous) throw new NotFoundError('Non-Conformance');
      if (previous.version !== expectedVersion) {
        throw new ConcurrencyError('NCR was modified by another user.');
      }

      const updated = await trx
        .updateTable('non_conformances')
        .set({
          title: input.title || previous.title,
          description: input.description !== undefined ? input.description : previous.description,
          status: input.status || previous.status,
          disposition: input.disposition !== undefined ? input.disposition : previous.disposition,
          target_resolution: input.targetResolution !== undefined ? input.targetResolution : previous.target_resolution,
          updated_by: userId,
          version: expectedVersion + 1,
        })
        .where('id', '=', ncrId)
        .where('version', '=', expectedVersion)
        .returningAll()
        .executeTakeFirst();

      if (!updated) throw new ConcurrencyError('Concurrent modification detected.');

      await auditService.log(trx, {
        tenantId,
        entityType: 'non_conformance',
        entityId: ncrId,
        action: input.status && input.status !== previous.status ? 'transition' : 'update',
        userId,
        previousState: { status: previous.status, title: previous.title },
        currentState: { status: updated.status, title: updated.title },
        changedFields: Object.keys(input),
        description: `NCR ${previous.ncr_number} updated`,
        correlationId,
      });

      return updated;
    });
  }

  async delete(tenantId: string, ncrId: string, userId: string, correlationId: string) {
    const db = getDb();
    return db.transaction().execute(async (trx) => {
      const ncr = await trx
        .selectFrom('non_conformances')
        .where('id', '=', ncrId)
        .where('tenant_id', '=', tenantId)
        .selectAll()
        .executeTakeFirst();

      if (!ncr) throw new NotFoundError('Non-Conformance');

      await trx.deleteFrom('non_conformances').where('id', '=', ncrId).execute();

      await auditService.log(trx, {
        tenantId,
        entityType: 'non_conformance',
        entityId: ncrId,
        action: 'delete',
        userId,
        previousState: { title: ncr.title, ncrNumber: ncr.ncr_number },
        description: `NCR ${ncr.ncr_number} deleted`,
        correlationId,
      });
    });
  }

  private async generateNCRNumber(
    trx: Kysely<Database>,
    tenantId: string,
  ): Promise<string> {
    const prefix = 'NCR';
    const sequenceKey = 'NCR';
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

export const capaService = new CAPAService();
export const ncrService = new NCRService();
