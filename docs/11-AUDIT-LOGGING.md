# 11 — Audit Logging Strategy

## 11.1 Overview

The audit trail is a **core cross-cutting concern** that provides a complete, immutable record of all system activities. It is essential for ISO 9001 compliance (Clause 7.5 — Documented Information, Clause 9.1 — Monitoring and Measurement).

### Principles

1. **Immutability**: Audit records are append-only; never updated or deleted.
2. **Completeness**: Every state change, user action, and system event is logged.
3. **Tamper-Evident**: Records include cryptographic signatures for integrity verification.
4. **Tenant-Scoped**: All records are scoped to a tenant for multi-tenant isolation.
5. **Queryable**: Full-text search, filtering, and export capabilities.

---

## 11.2 What Gets Audited

| Category | Events |
|----------|--------|
| **Authentication** | Login, logout, failed login, token refresh, password change |
| **User Management** | User creation, update, deletion, role assignment, status change |
| **Document Management** | Create, update, version, approve, reject, publish, archive, restore, delete, download |
| **Project Management** | Create, update, status change, member add/remove, milestone change |
| **Task Management** | Create, update, assign, status change, comment, time entry, delete |
| **Quality Management** | CAPA create/update/close, NCR create/resolve/escalate |
| **Audit Management** | Audit create/schedule/complete, finding create/update |
| **Training** | Program create/update, record create/complete, competency change |
| **Knowledge Base** | Article create/update/publish/archive, comment, reaction |
| **Workflow** | Instance start, transition, assign, complete, cancel |
| **System** | Configuration change, permission change, tenant settings update |
| **Data Export** | Report generation, data export, bulk operations |

---

## 11.3 Audit Record Schema

```sql
CREATE TABLE qms.audit_log (
    id                  BIGSERIAL PRIMARY KEY,
    tenant_id           UUID NOT NULL REFERENCES qms.tenants(id),
    entity_type         VARCHAR(100) NOT NULL,
    entity_id           UUID NOT NULL,
    action              VARCHAR(30) NOT NULL,
    user_id             UUID REFERENCES qms.users(id),
    user_ip             INET,
    user_agent          VARCHAR(500),
    previous_state      JSONB,
    current_state       JSONB,
    changed_fields      TEXT[],
    description         TEXT,
    correlation_id      UUID,
    metadata            JSONB NOT NULL DEFAULT '{}',
    signature           VARCHAR(255),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```

### Field Descriptions

| Field | Description |
|-------|-------------|
| `id` | Auto-incrementing primary key (immutable sequence) |
| `tenant_id` | Tenant scoping |
| `entity_type` | Type of entity affected (e.g., `document`, `capa`, `user`) |
| `entity_id` | UUID of the affected entity |
| `action` | Action performed (create, update, delete, approve, etc.) |
| `user_id` | User who performed the action (nullable for system actions) |
| `user_ip` | IP address of the user |
| `user_agent` | Browser/client information |
| `previous_state` | JSON snapshot of entity before change |
| `current_state` | JSON snapshot of entity after change |
| `changed_fields` | Array of field names that were modified |
| `description` | Human-readable description of the change |
| `correlation_id` | Links related events across services |
| `metadata` | Additional context (source service, version, etc.) |
| `signature` | HMAC signature for integrity verification |
| `created_at` | Timestamp of the event |

---

## 11.4 Audit Logging Middleware

```typescript
// shared/middleware/audit.middleware.ts
import { Context, Next } from 'hono';
import { v4 as uuidv4 } from 'uuid';
import crypto from 'crypto';

export const auditMiddleware = async (ctx: Context, next: Next) => {
  const correlationId = uuidv4();
  ctx.set('correlationId', correlationId);
  
  const startTime = Date.now();
  
  // Execute the route handler
  await next();
  
  // Only log for mutating operations
  const method = ctx.req.method;
  if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    return;
  }
  
  const endTime = Date.now();
  
  // Build audit record
  const auditRecord = {
    tenantId: ctx.get('tenant')?.id,
    entityType: inferEntityType(ctx.req.path),
    entityId: extractEntityId(ctx.req.path),
    action: mapAction(method, ctx.req.path),
    userId: ctx.get('user')?.id,
    userIp: ctx.req.header('x-forwarded-for') || ctx.req.header('x-real-ip'),
    userAgent: ctx.req.header('user-agent'),
    previousState: ctx.get('previousState'),
    currentState: ctx.get('currentState'),
    changedFields: ctx.get('changedFields'),
    description: buildDescription(ctx),
    correlationId,
    metadata: {
      source: 'api',
      method,
      path: ctx.req.path,
      statusCode: ctx.res.status,
      durationMs: endTime - startTime,
      requestId: ctx.get('requestId'),
    },
  };
  
  // Sign the record
  auditRecord.signature = signAuditRecord(auditRecord);
  
  // Store asynchronously (don't block response)
  setImmediate(() => {
    storeAuditRecord(auditRecord).catch(err => {
      console.error('Failed to store audit record:', err);
    });
  });
};

function signAuditRecord(record: any): string {
  const data = JSON.stringify({
    id: record.correlationId,
    tenantId: record.tenantId,
    entityType: record.entityType,
    entityId: record.entityId,
    action: record.action,
    userId: record.userId,
    timestamp: new Date().toISOString(),
  });
  
  return crypto
    .createHmac('sha256', process.env.AUDIT_SECRET_KEY!)
    .update(data)
    .digest('hex');
}
```

---

## 11.5 Audit Record Capture in Services

```typescript
// Example: Document Service with audit capture
async function updateDocument(ctx: Context, id: string, data: UpdateDocumentInput) {
  return db.transaction(async (tx) => {
    // 1. Get current state
    const previousState = await tx.query(
      `SELECT * FROM qms.documents WHERE id = $1`,
      [id]
    );
    
    // 2. Update document
    const result = await tx.query(
      `UPDATE qms.documents 
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           status = COALESCE($3, status),
           updated_at = NOW(),
           updated_by = $4
       WHERE id = $5
       RETURNING *`,
      [data.title, data.description, data.status, ctx.get('user').id, id]
    );
    
    const currentState = result.rows[0];
    
    // 3. Calculate changed fields
    const changedFields = Object.keys(data).filter(
      key => JSON.stringify(previousState.rows[0]?.[key]) !== JSON.stringify(currentState[key])
    );
    
    // 4. Set audit context for middleware
    ctx.set('previousState', previousState.rows[0]);
    ctx.set('currentState', currentState);
    ctx.set('changedFields', changedFields);
    
    return currentState;
  });
}
```

---

## 11.6 Audit Log Query API

```typescript
// routes/audit-log.routes.ts
app.get('/api/v1/audit-log', zValidator('query', auditLogQuerySchema), async (ctx) => {
  const query = ctx.req.valid('query');
  
  const whereClause = buildAuditWhereClause(query);
  const params = buildAuditParams(query);
  
  const results = await db.query(
    `SELECT al.*, u.display_name as user_name, u.email as user_email
     FROM qms.audit_log al
     LEFT JOIN qms.users u ON al.user_id = u.id
     WHERE ${whereClause}
     ORDER BY al.created_at DESC
     LIMIT $1 OFFSET $2`,
    [...params, query.pageSize || 20, ((query.page || 1) - 1) * (query.pageSize || 20)]
  );
  
  const count = await db.query(
    `SELECT COUNT(*) FROM qms.audit_log WHERE ${whereClause}`,
    params
  );
  
  return ctx.json({
    success: true,
    data: results.rows,
    meta: {
      total: parseInt(count.rows[0].count),
      page: query.page || 1,
      pageSize: query.pageSize || 20,
    },
  });
});

// Export endpoint
app.get('/api/v1/audit-log/export', async (ctx) => {
  const query = ctx.req.query();
  const format = query.format || 'csv';
  
  const results = await db.query(
    `SELECT al.id, al.entity_type, al.entity_id, al.action, al.description,
            u.display_name as user_name, u.email as user_email,
            al.user_ip, al.created_at, al.previous_state, al.current_state,
            al.changed_fields, al.correlation_id, al.signature
     FROM qms.audit_log al
     LEFT JOIN qms.users u ON al.user_id = u.id
     WHERE al.tenant_id = current_setting('app.current_tenant_id')::UUID
     ORDER BY al.created_at DESC`,
    []
  );
  
  if (format === 'csv') {
    const csv = convertToCSV(results.rows);
    ctx.header('Content-Type', 'text/csv');
    ctx.header('Content-Disposition', 'attachment; filename="audit-log.csv"');
    return ctx.body(csv);
  }
  
  // PDF export with formatting
  return ctx.json({ success: true, data: results.rows });
});
```

---

## 11.7 Integrity Verification

```typescript
// infrastructure/audit/verifier.ts
import crypto from 'crypto';

export class AuditVerifier {
  /**
   * Verify the integrity of an audit record chain
   */
  async verifyChain(tenantId: string, fromDate?: Date, toDate?: Date): Promise<{ valid: boolean; invalidCount: number; details: any[] }> {
    const records = await db.query(
      `SELECT * FROM qms.audit_log 
       WHERE tenant_id = $1 
         AND ($2 IS NULL OR created_at >= $2)
         AND ($3 IS NULL OR created_at <= $3)
       ORDER BY id ASC`,
      [tenantId, fromDate, toDate]
    );
    
    const invalidRecords = [];
    
    for (const record of records.rows) {
      const expectedSignature = this.calculateSignature(record);
      if (record.signature !== expectedSignature) {
        invalidRecords.push({
          id: record.id,
          entityType: record.entity_type,
          entityId: record.entity_id,
          action: record.action,
          createdAt: record.created_at,
        });
      }
    }
    
    return {
      valid: invalidRecords.length === 0,
      invalidCount: invalidRecords.length,
      details: invalidRecords,
    };
  }

  private calculateSignature(record: any): string {
    const data = JSON.stringify({
      id: record.correlation_id,
      tenantId: record.tenant_id,
      entityType: record.entity_type,
      entityId: record.entity_id,
      action: record.action,
      userId: record.user_id,
      timestamp: record.created_at.toISOString(),
    });
    
    return crypto
      .createHmac('sha256', process.env.AUDIT_SECRET_KEY!)
      .update(data)
      .digest('hex');
  }
}
```

---

## 11.8 Retention Policy

| Record Type | Retention Period | Action After Retention |
|------------|-----------------|----------------------|
| Authentication events | 2 years | Archive to cold storage |
| Document events | 10 years | Archive to cold storage |
| CAPA events | 10 years | Archive to cold storage |
| Audit events | 10 years | Archive to cold storage |
| Training events | 5 years | Archive to cold storage |
| System configuration | 10 years | Archive to cold storage |
| General events | 5 years | Delete (anonymized) |

### Automated Retention Script

```sql
-- Run monthly via cron job
CREATE OR REPLACE FUNCTION qms.archive_old_audit_records()
RETURNS void AS $$
DECLARE
  cutoff_date DATE := NOW() - INTERVAL '5 years';
BEGIN
  -- Move old records to archive table
  INSERT INTO qms.audit_log_archive
  SELECT * FROM qms.audit_log
  WHERE created_at < cutoff_date
    AND entity_type NOT IN ('document', 'capa', 'audit');
  
  -- Delete archived records from main table
  DELETE FROM qms.audit_log
  WHERE created_at < cutoff_date
    AND entity_type NOT IN ('document', 'capa', 'audit');
END;
$$ LANGUAGE plpgsql;

-- Archive table for long-term retention
CREATE TABLE qms.audit_log_archive (
    LIKE qms.audit_log INCLUDING ALL
) PARTITION BY RANGE (created_at);
```

---

## 11.9 ISO 9001 Audit Trail Mapping

| ISO 9001 Requirement | Audit Log Coverage |
|---------------------|-------------------|
| 7.5.3 Control of documented information | All document events (create, version, approve, publish, archive) |
| 8.5.1 Control of production/service provision | Task events, project status changes |
| 8.5.2 Identification and traceability | Document version history, workflow transitions |
| 8.7 Control of nonconforming outputs | NCR creation, resolution, escalation events |
| 9.1 Monitoring, measurement, analysis | All reporting and export events |
| 9.2 Internal audit | Audit creation, finding, closure events |
| 10.2 Nonconformity and corrective action | CAPA lifecycle events, effectiveness checks |
