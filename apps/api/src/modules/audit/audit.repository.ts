// Audit repository — read-only queries for audit log
import type { Kysely } from 'kysely';
import type { Database } from '../../infrastructure/database/types.js';

export interface AuditLogFilters {
  entityType?: string;
  entityId?: string;
  userId?: string;
  action?: string;
  fromDate?: Date;
  toDate?: Date;
  page?: number;
  pageSize?: number;
}

export class AuditRepository {
  constructor(private db: Kysely<Database>) {}

  async findAll(filters: AuditLogFilters) {
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const offset = (page - 1) * pageSize;

    let query = this.db
      .selectFrom('audit_log')
      .selectAll()
      .orderBy('created_at', 'desc')
      .limit(pageSize)
      .offset(offset);

    if (filters.entityType) {
      query = query.where('entity_type', '=', filters.entityType);
    }
    if (filters.entityId) {
      query = query.where('entity_id', '=', filters.entityId);
    }
    if (filters.userId) {
      query = query.where('user_id', '=', filters.userId);
    }
    if (filters.action) {
      query = query.where('action', '=', filters.action);
    }
    if (filters.fromDate) {
      query = query.where('created_at', '>=', filters.fromDate);
    }
    if (filters.toDate) {
      query = query.where('created_at', '<=', filters.toDate);
    }

    const data = await query.execute();

    // Count query
    let countQuery = this.db.selectFrom('audit_log').select((eb) =>
      eb.fn.countAll<number>().as('total'),
    );
    if (filters.entityType) countQuery = countQuery.where('entity_type', '=', filters.entityType);
    if (filters.entityId) countQuery = countQuery.where('entity_id', '=', filters.entityId);
    if (filters.userId) countQuery = countQuery.where('user_id', '=', filters.userId);
    if (filters.action) countQuery = countQuery.where('action', '=', filters.action);
    if (filters.fromDate) countQuery = countQuery.where('created_at', '>=', filters.fromDate);
    if (filters.toDate) countQuery = countQuery.where('created_at', '<=', filters.toDate);

    const countResult = await countQuery.executeTakeFirst();
    const total = Number(countResult?.total || 0);

    return {
      data,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async findByEntity(entityType: string, entityId: string) {
    return this.db
      .selectFrom('audit_log')
      .where('entity_type', '=', entityType)
      .where('entity_id', '=', entityId)
      .orderBy('created_at', 'desc')
      .selectAll()
      .execute();
  }

  async findByUser(userId: string, page = 1, pageSize = 20) {
    const offset = (page - 1) * pageSize;

    const data = await this.db
      .selectFrom('audit_log')
      .where('user_id', '=', userId)
      .orderBy('created_at', 'desc')
      .selectAll()
      .limit(pageSize)
      .offset(offset)
      .execute();

    return data;
  }
}
