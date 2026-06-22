// Audit Service — writes audit records INSIDE the caller's transaction
// This is the authoritative audit mechanism (not the middleware)
// Fixes: P0-1.2 (audit records survive process crashes)
import crypto from 'crypto';
import type { Kysely } from 'kysely';
import type { Database } from '../../infrastructure/database/types.js';
import { getConfig } from '../../config/index.js';

export interface AuditLogInput {
  tenantId: string;
  entityType: string;
  entityId: string;
  action: string;
  userId?: string;
  userIp?: string;
  userAgent?: string;
  previousState?: Record<string, unknown> | null;
  currentState?: Record<string, unknown> | null;
  changedFields?: string[];
  description?: string;
  correlationId?: string;
  metadata?: Record<string, unknown>;
}

export class AuditService {
  /**
   * Write an audit record. MUST be called inside a db.transaction() block.
   * The `trx` parameter guarantees atomicity with the business operation.
   *
   * If the transaction rolls back, the audit record rolls back too —
   * this is correct behavior (no false audit trail).
   */
  async log(trx: Kysely<Database>, record: AuditLogInput): Promise<void> {
    const config = getConfig();
    const signature = this.signRecord(record, config.AUDIT_SECRET_KEY);

    await trx
      .insertInto('audit_log')
      .values({
        tenant_id: record.tenantId,
        entity_type: record.entityType,
        entity_id: record.entityId,
        action: record.action,
        user_id: record.userId || null,
        user_ip: record.userIp || null,
        user_agent: record.userAgent || null,
        previous_state: record.previousState || null,
        current_state: record.currentState || null,
        changed_fields: record.changedFields || null,
        description: record.description || null,
        correlation_id: record.correlationId || null,
        metadata: record.metadata || {},
        signature,
      })
      .execute();
  }

  private signRecord(record: AuditLogInput, secret: string): string {
    const data = JSON.stringify({
      tenantId: record.tenantId,
      entityType: record.entityType,
      entityId: record.entityId,
      action: record.action,
      userId: record.userId,
      timestamp: new Date().toISOString(),
    });

    return crypto.createHmac('sha256', secret).update(data).digest('hex');
  }
}

// Singleton
export const auditService = new AuditService();
