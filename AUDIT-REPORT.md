# QMS Platform — SAD Audit Report

**Audit Date:** 2026-06-21  
**Documents Reviewed:** 00–17 (18 documents, ~290 KB)  
**Auditor:** Arena.ai Agent Mode  
**Status:** Draft — Ready for Review

---

## Executive Summary

This is a **well-architected system** with clear DDD alignment, thorough ISO 9001 mapping, and commendable attention to dependency version security. The overall architecture is sound for an MVP QMS platform. However, the audit reveals **5 critical (P0) issues**, **11 high (P1) issues**, and numerous medium/low findings that must be addressed before production deployment. Several issues — particularly the SQL injection vectors in the base repository, the fire-and-forget audit logging, and the RLS schema bug on the `users` table — represent real security and compliance risks.

---

## 1. CRITICAL Issues (P0) — Must Fix Before Any Deployment

### 1.1 SQL Injection in BaseRepository

**Documents:** 06-BACKEND-ARCHITECTURE §6.5  
**Severity:** 🔴 Critical — Remote code execution / data breach

The `BaseRepository` class constructs SQL by interpolating `Object.keys(data)` directly into query strings:

```typescript
// VULNERABLE CODE
const keys = Object.keys(data);
const setClause = keys.map((key, i) => `${key} = $${i + 1}`).join(', ');
const query = `UPDATE ${this.tableName} SET ${setClause} WHERE id = $${keys.length + 1}`;
```

Column names from `Object.keys(data)` are injected raw into the SQL string. A malicious payload like `{ "title; DROP TABLE qms.documents;--": "x" }` would execute arbitrary DDL. Even without malicious intent, any unexpected key silently becomes a column reference.

**Fix:** Whitelist allowed columns per table. Use a mapping object or Zod schema to validate keys before interpolation:
```typescript
const allowedColumns = this.getColumnWhitelist();
const filteredKeys = Object.keys(data).filter(k => allowedColumns.includes(k));
```

---

### 1.2 Audit Log Fire-and-Forget — Records Can Be Lost

**Documents:** 11-AUDIT-LOGGING §11.4  
**Severity:** 🔴 Critical — ISO 9001 compliance failure

The audit middleware stores records asynchronously and never awaits completion:

```typescript
// DANGEROUS — fire-and-forget
setImmediate(() => {
  storeAuditRecord(auditRecord).catch(err => {
    console.error('Failed to store audit record:', err);
  });
});
```

If the process crashes, restarts, or the DB connection pool is exhausted between `setImmediate` and the actual INSERT, audit records are silently lost. For a system whose **core value proposition** is immutable audit trails for ISO 9001 compliance, this is unacceptable.

**Fix:** Audit records MUST be written within the same database transaction as the business operation. Use the service-layer `AuditService` inside transactions (as the `DocumentService` example already does correctly), and remove the fire-and-forget pattern from the middleware. The middleware should only augment the context; the service should persist.

---

### 1.3 RLS Schema Bug — `users` Table Has No `tenant_id`

**Documents:** 03-POSTGRESQL-SCHEMA §3.1, §3.11  
**Severity:** 🔴 Critical — Multi-tenant isolation breach

The `users` table has RLS enabled:
```sql
ALTER TABLE qms.users ENABLE ROW LEVEL SECURITY;
```

But the `users` table **does not have a `tenant_id` column**. The standard RLS policy pattern used everywhere else is:
```sql
USING (tenant_id = current_setting('app.current_tenant_id')::UUID)
```

This policy cannot be applied to `users`. If no policy is created, RLS with no policies means **nobody can read the table**. If a flawed policy is created (e.g., based on a join), it may leak cross-tenant user data. This is a design gap: users exist across tenants (via `user_tenant_mappings`), but RLS expects `tenant_id` on every row.

**Fix:** Either:
- (A) Add `tenant_id` to `users` and treat users as tenant-scoped (simpler, but limits cross-tenant user sharing), or
- (B) Keep `users` without `tenant_id`, do NOT enable RLS on `users`, and enforce tenant-scoped user access exclusively through `user_tenant_mappings` with a join-based policy, or
- (C) Create a security-barrier view `qms.tenant_users` that joins `users` + `user_tenant_mappings` and apply RLS on the view.

Option (C) is recommended for the current design.

---

### 1.4 FRONTEND_URL Not Validated — CORS Bypass Risk in Production

**Documents:** 06-BACKEND-ARCHITECTURE §6.6, §6.9; 17-DEPENDENCY-AUDIT §17.5  
**Severity:** 🔴 Critical — CORS credential reflection

The env schema defines:
```typescript
FRONTEND_URL: z.string().default('http://localhost:5173')
```

In production, if `FRONTEND_URL` is accidentally unset, it defaults to `localhost`, meaning:
- Socket.IO CORS will accept connections from `localhost` only (benign but broken)
- But more critically, there's **no validation preventing `FRONTEND_URL` from being set to `*`** (wildcard). Combined with `credentials: true`, this would re-expose the CVE-2026 CORS credential-reflection vulnerability that the Hono version pin is supposed to fix.

**Fix:** Add validation to the env schema:
```typescript
FRONTEND_URL: z.string().url().refine(
  url => !url.includes('*'),
  { message: 'FRONTEND_URL must not be a wildcard in production' }
).refine(
  url => process.env.NODE_ENV !== 'production' || url !== 'http://localhost:5173',
  { message: 'FRONTEND_URL must not be localhost in production' }
)
```

---

### 1.5 JWT Stored in localStorage — XSS Token Theft

**Documents:** 07-FRONTEND-ARCHITECTURE §7.8, §7.9  
**Severity:** 🔴 Critical — Authentication bypass via XSS

The frontend stores and retrieves JWTs from `localStorage`:
```typescript
const token = localStorage.getItem('auth_token');
```

`localStorage` is fully accessible to any JavaScript running on the page. A single XSS vulnerability (e.g., in the Markdown editor, comment fields, or a third-party dependency) allows an attacker to steal the JWT and impersonate any user. For a QMS platform handling quality records, this is a significant risk.

The SAD-MASTER document §9.1 mentions "Refresh tokens stored in httpOnly cookies" but the implementation contradicts this.

**Fix:**
- Store the access token in an `httpOnly` + `Secure` + `SameSite=Strict` cookie
- Use `Authorization: Bearer` header via a fetch interceptor that reads the cookie server-side
- If keeping localStorage for the MVP, add a strict Content Security Policy (CSP) header and sanitize all user-generated content aggressively

---

## 2. HIGH Issues (P1) — Fix Before MVP

### 2.1 EventBus Is Single-Process — Breaks with Multiple API Replicas

**Documents:** 10-EVENT-DRIVEN-ARCHITECTURE §10.3; 14-DEPLOYMENT-ARCHITECTURE §14.3  
**Severity:** 🟠 High

The `EventBus` uses Node.js `EventEmitter`, which is in-process only. The production architecture runs **2 API replicas**. Events published on instance A won't be received by handlers on instance B. This breaks:
- Real-time notifications (some users won't see updates)
- Workflow triggers (some workflows won't start)
- Socket.IO broadcasts (only users connected to the same instance get events)

**Fix:** Use Redis Pub/Sub as the event transport layer. The current `EventEmitter` can be kept for in-process optimization, but cross-instance events must go through Redis. This aligns with the already-planned Redis infrastructure in docker-compose.prod.yml.

---

### 2.2 No Optimistic Concurrency / Version Columns

**Documents:** 01-DDD-ARCHITECTURE §4.5; 03-POSTGRESQL-SCHEMA  
**Severity:** 🟠 High

The DDD document explicitly states: *"Optimistic Concurrency: All aggregates use version column for optimistic locking"* (§4.5). However:
- **No table** in the PostgreSQL schema includes a `version` or `optimistic_lock` column
- **No repository method** checks version before updates
- Two concurrent edits to the same document, task, or CAPA will silently overwrite each other (last-write-wins)

**Fix:** Add `version INTEGER NOT NULL DEFAULT 1` to all aggregate-root tables, and add a `WHERE version = $expected_version` clause to all UPDATE statements with an increment.

---

### 2.3 Missing `deliverables` Table

**Documents:** 03-POSTGRESQL-SCHEMA; 04-ERD; 05-API-SPECIFICATIONS §5.6  
**Severity:** 🟠 High

The ERD shows `PROJECTS ||--o{ DELIVERABLES` and the API defines `GET/POST/PATCH /projects/:id/deliverables`, but there is **no `deliverables` table** in the schema DDL. The DDD context also lists `Deliverable` within the Project aggregate.

**Fix:** Add a `qms.project_deliverables` table with fields: `id`, `project_id`, `name`, `description`, `status`, `due_date`, `type`, `created_by`, `updated_by`, `created_at`, `updated_at`.

---

### 2.4 Audit Log Partitioning — Circular Definition & Schema Conflict

**Documents:** 03-POSTGRESQL-SCHEMA §3.9, §3.12  
**Severity:** 🟠 High

Section 3.9 defines `audit_log` as a regular table. Section 3.12 then tries to redefine it as partitioned:
```sql
CREATE TABLE qms.audit_log (
  LIKE qms.audit_log INCLUDING DEFAULTS
) PARTITION BY RANGE (created_at);
```

This creates a circular reference — `LIKE qms.audit_log` references the table being replaced. This DDL will fail at migration time. Also, the `BIGSERIAL` primary key is incompatible with partitioning in PostgreSQL 18 (must use `GENERATED ALWAYS AS IDENTITY` or a non-conflicting approach).

**Fix:** Define `audit_log` as `PARTITION BY RANGE (created_at)` from the start in migration 041, and remove the duplicate definition in §3.12. Use `IDENTITY` column instead of `BIGSERIAL`.

---

### 2.5 Typo in `document_approvals` Index

**Documents:** 03-POSTGRESQL-SCHEMA §3.2  
**Severity:** 🟠 High (migration will fail)

```sql
CREATE INDEX idx_doc_approvals_reviewer ON qms.document_approvals(reviewers_id);
```

The column is `reviewer_id` (singular), not `reviewers_id` (plural). This will cause the migration to fail.

**Fix:** Change to `reviewer_id`.

---

### 2.6 `updated_at` Triggers Missing for Many Tables

**Documents:** 13-DATABASE-MIGRATION §13.6  
**Severity:** 🟠 High

The trigger migration only covers 9 tables:
```
'tenants', 'users', 'documents', 'projects', 'tasks', 'capas', 'audits', 'articles', 'workflow_definitions'
```

But at least 10 more tables have `updated_at` columns and need the trigger:
- `roles`, `document_categories`, `milestones`, `capa_actions`, `training_programs`, `training_modules`, `training_records`, `user_competencies`, `kb_categories`, `article_comments`, `audit_checklists`, `audit_findings`, `non_conformances`

**Fix:** Add all tables with `updated_at` columns to the trigger array.

---

### 2.7 Number Generation Functions — Race Condition

**Documents:** 13-DATABASE-MIGRATION §13.7  
**Severity:** 🟠 High

`generate_document_number`, `generate_project_number`, and `generate_capa_number` all use:
```sql
SELECT COALESCE(MAX(...), 0) + 1 INTO v_sequence FROM ...
```

This is a classic race condition. Two concurrent transactions can read the same MAX value and generate the same number, violating the UNIQUE constraint (causing a transaction failure) or worse, if the UNIQUE constraint is missing for a specific code path.

**Fix:** Use PostgreSQL `SEQUENCE` objects per category (or per tenant), or use `INSERT ... ON CONFLICT` with retry, or use advisory locks (`pg_advisory_xact_lock`).

---

### 2.8 `set_config` Tenant Leak via Connection Pooling

**Documents:** 13-DATABASE-MIGRATION §13.5  
**Severity:** 🟠 High

```sql
PERFORM set_config('app.current_tenant_id', tenant_id::text, false);
```

The `false` parameter means the setting persists for the **session**, not just the current transaction. With connection pooling (pgBouncer in transaction mode, or even node-postgres pool reuse), the tenant ID can leak across requests. User A's query could run under User B's tenant context.

**Fix:** Use `true` for the `is_local` parameter:
```sql
PERFORM set_config('app.current_tenant_id', tenant_id::text, true);
```
This scopes the setting to the current transaction, which is the correct behavior for RLS.

---

### 2.9 Nginx Serves Files Without Auth/Audit

**Documents:** 14-DEPLOYMENT-ARCHITECTURE §14.4  
**Severity:** 🟠 High

```nginx
location /files/ {
  alias /app/storage/;
  autoindex off;
}
```

This serves files directly, bypassing the HonoJS API entirely. There is no authentication, no RBAC check, no audit trail for downloads. Any user who knows or guesses a file path can download any document attachment, including confidential quality records.

**Fix:** Remove the `/files/` location from Nginx. Route all file access through the API (`/api/v1/documents/:id/attachments/:aid/download`) which enforces auth, RBAC, and audit logging.

---

### 2.10 Event Handlers Missing Error Handling

**Documents:** 10-EVENT-DRIVEN-ARCHITECTURE §10.5  
**Severity:** 🟠 High

Node.js `EventEmitter` throws (and crashes the process) if an `'error'` event is emitted with no listener. The event handlers (`AuditLoggerHandler`, `NotificationHandler`, `WorkflowTriggerHandler`) have no try/catch. A failed DB write in any handler will crash the entire API server.

**Fix:** Wrap all handler bodies in try/catch, and add a global `EventBus.on('error', ...)` handler.

---

### 2.11 `domain_events` Table Missing from RLS Policy List

**Documents:** 13-DATABASE-MIGRATION §13.5  
**Severity:** 🟠 High

The RLS enablement migration (044) lists tables to enable RLS on, but `domain_events` (created in migration 043) is missing. Since `domain_events` contains `tenant_id`, it should be protected by RLS. Without it, a query on `domain_events` could return events from other tenants.

**Fix:** Add `'domain_events'` to the RLS tables array in migration 044.

---

## 3. MEDIUM Issues (P2) — Fix Before Phase 7

### 3.1 Double Audit Logging Mechanism

**Documents:** 06-BACKEND-ARCHITECTURE §6.4; 11-AUDIT-LOGGING §11.4–11.5  
**Severity:** 🟡 Medium

The system has two overlapping audit mechanisms:
1. `auditMiddleware` — logs HTTP mutating requests
2. `AuditService` called from within service methods

For operations like document creation, **both** mechanisms will fire, creating duplicate audit log entries. The middleware also depends on `ctx.set('previousState')` being set by the service, creating tight coupling between middleware and business logic.

**Fix:** Choose one authoritative mechanism. Recommended: use the service-level `AuditService` within transactions (it has full access to before/after state), and demote the middleware to a lightweight request-logger only (method, path, status code, duration — no entity-level state).

---

### 3.2 `role_competencies` Uses `role_name` Instead of `role_id`

**Documents:** 03-POSTGRESQL-SCHEMA §3.6  
**Severity:** 🟡 Medium

```sql
role_name VARCHAR(100) NOT NULL,
```

This stores a denormalized role name instead of a foreign key to `roles.id`. If a role is renamed, competency mappings break silently.

**Fix:** Replace `role_name` with `role_id UUID NOT NULL REFERENCES qms.roles(id)`.

---

### 3.3 `training_modules.content_type` Has Suspicious Value `'ojob'`

**Documents:** 03-POSTGRESQL-SCHEMA §3.6  
**Severity:** 🟡 Medium

```sql
content_type VARCHAR(20) CHECK (content_type IN ('document', 'video', 'quiz', 'workshop', 'ojob'))
```

`'ojob'` appears to be a typo or abbreviation. Should this be `'on_the_job'`? The constraint is only 20 characters, so `'on_the_job'` (10 chars) would fit.

**Fix:** Confirm intended value and update the CHECK constraint.

---

### 3.4 `document_versions.content` Is Nullable

**Documents:** 03-POSTGRESQL-SCHEMA §3.2  
**Severity:** 🟡 Medium

The `content` column in `document_versions` is `JSONB` (nullable), but a version with no content and no file_path is semantically meaningless and violates the "full content preservation" principle stated in §12.1.

**Fix:** Add a CHECK constraint:
```sql
CONSTRAINT chk_doc_version_content CHECK (content IS NOT NULL OR file_path IS NOT NULL)
```

---

### 3.5 `competency_matrix` Missing Tenant Index

**Documents:** 03-POSTGRESQL-SCHEMA §3.6  
**Severity:** 🟡 Medium

Every other tenant-scoped table has a `CREATE INDEX idx_xxx_tenant ON qms.xxx(tenant_id)`, but `competency_matrix` is missing one. This will cause slow queries when filtering by tenant.

**Fix:** Add `CREATE INDEX idx_competency_matrix_tenant ON qms.competency_matrix(tenant_id);`

---

### 3.6 `node-pg-migrate` Doesn't Match SQL File Convention

**Documents:** 13-DATABASE-MIGRATION §13.1, §13.2  
**Severity:** 🟡 Medium

The document claims to use `node-pg-migrate` with "plain SQL files," but `node-pg-migrate` expects JavaScript/TypeScript migration files that export `up`/`down` functions. The naming convention `001_create_schema.sql` doesn't match `node-pg-migrate`'s timestamp-based naming convention either.

**Fix:** Either:
- (A) Switch to a SQL-first migration tool like `pg-migrator` or `flyway`, or
- (B) Wrap each SQL file in a `node-pg-migrate` compatible JS module using `db.sql(file)` or `db.query()`.

---

### 3.7 Hono RPC Client Doesn't Auto-Inject Auth Headers

**Documents:** 07-FRONTEND-ARCHITECTURE §7.8  
**Severity:** 🟡 Medium

The API client manually calls `getAuthHeaders()` on every request:
```typescript
const res = await client.api.v1.documents.$get(
  { query: filters },
  { headers: getAuthHeaders() }  // Must be on EVERY call
);
```

This is error-prone — a developer who forgets `getAuthHeaders()` will silently send unauthenticated requests. Hono's `hc` client supports default headers via middleware or a custom fetch wrapper.

**Fix:** Use Hono's client with a custom `fetch` that auto-injects auth headers:
```typescript
const client = hc<AppType>(API_URL, {
  fetch: (input, init) => {
    const headers = { ...init?.headers, ...getAuthHeaders() };
    return fetch(input, { ...init, headers });
  }
});
```

---

### 3.8 Production Compose Still Uses `postgres:16-alpine`

**Documents:** 14-DEPLOYMENT-ARCHITECTURE §14.3  
**Severity:** 🟡 Medium

The development compose was updated to `postgres:18-alpine` (per the dependency audit recommendation), but the production compose still uses `postgres:16-alpine`. Inconsistent.

**Fix:** Update `docker-compose.prod.yml` to `postgres:18-alpine` after staging validation.

---

### 3.9 CI/CD Pipeline Also Uses `postgres:16-alpine`

**Documents:** 14-DEPLOYMENT-ARCHITECTURE §14.8  
**Severity:** 🟡 Medium

The GitHub Actions test service uses `postgres:16-alpine`, while development uses 18. Tests may not catch 18-specific behaviors.

**Fix:** Align CI PostgreSQL version with the target deployment version.

---

### 3.10 Audit Log Export Has No Pagination

**Documents:** 11-AUDIT-LOGGING §11.6  
**Severity:** 🟡 Medium

The `/api/v1/audit-log/export` endpoint queries all matching records without pagination:
```sql
SELECT al.id, ... FROM qms.audit_log al ... ORDER BY al.created_at DESC
```

For a system with 10+ years of retention, this could return millions of rows and cause OOM.

**Fix:** Add cursor-based pagination or streaming (e.g., `pg-query-stream`) for export endpoints.

---

## 4. LOW Issues (P3) — Address When Convenient

### 4.1 No WebSocket Re-authentication on Token Expiry

The Socket.IO connection authenticates once at connection time. If the JWT expires during a long-lived WebSocket session, the connection remains active with no re-authentication. This is a minor security gap.

### 4.2 `EventReplayer` Is Incomplete

Only handles 4 document event types. A real event replay system would need handlers for all event types across all bounded contexts. Document as "future work" or remove the incomplete implementation.

### 4.3 `audit_log_archive` Partitions Never Created

The archive table is defined as `PARTITION BY RANGE (created_at)` but no partitions are created, and no automated partition creation is documented.

### 4.4 Missing `admin` Action in Permission Seeds

The permission matrix defines `admin` as an action type, but the seed data in migration 049 doesn't include any `admin` action permissions.

### 4.5 No `web` Service Health Check

In docker-compose, `postgres` and `api` have health checks, but `web` does not. Add a basic health check.

### 4.6 `StorageService` Doesn't Validate Tenant Access

When storing/retrieving files, the `StorageService` accepts `tenantId` as a path component but doesn't verify that the calling user has access to that tenant's data. Auth must be enforced at the API route level.

### 4.7 Password Hashing Not Enforced at Schema Level

The `users.password_hash` column is just `VARCHAR(255)` with no CHECK constraint. The SAD-MASTER mentions bcrypt but nothing enforces this at the DB level. A future developer could store plaintext passwords.

### 4.8 Inconsistent FK Cascade Behavior

Some tables use `ON DELETE CASCADE` (e.g., `document_versions`), while others don't specify cascade behavior (e.g., `audit_findings.capa_id`). This should be consistently defined based on business rules.

---

## 5. Document Cross-Reference Inconsistencies

| # | Issue | Documents |
|---|-------|-----------|
| 1 | SAD-MASTER says "PostgreSQL 16", Dependency Audit says "use 18" | 00, 14, 17 |
| 2 | SAD-MASTER says "Refresh tokens in httpOnly cookies", code uses `localStorage` | SAD-MASTER §9.1, 07 §7.8 |
| 3 | DDD defines `Deliverable` aggregate, schema has no table | 01 §BC-3, 03 |
| 4 | DDD mandates optimistic locking (`version` column), schema has none | 01 §4.5, 03 |
| 5 | `permissions` table has 9 action types, matrix uses `admin` as a 10th | 03 §3.1, 08 |
| 6 | Migration file count (050) exceeds schema document's table count (32+) | 02, 13 |
| 7 | Development compose: `postgres:18-alpine`, production: `postgres:16-alpine` | 14 §14.2, §14.3 |

---

## 6. Strengths Worth Noting

1. **Excellent dependency audit (Doc 17)** — Proactive version pinning with CVE analysis is rare in SADs and demonstrates strong engineering discipline.
2. **Consistent bounded-context alignment** — Frontend modules, backend modules, database schemas, and API routes all map cleanly to the same 9 DDD contexts.
3. **ISO 9001 clause mapping** — Every major feature is traced to specific ISO clauses, which will significantly ease certification efforts.
4. **HMAC-signed audit trail** — The integrity verification system for audit records is well-designed (even though the persistence mechanism needs fixing).
5. **Migration-first database strategy** — SQL migrations over ORM gives full control over RLS, partitions, and custom types.
6. **Shared types package** — Single source of truth for TypeScript types across frontend and backend via the monorepo structure.
7. **Event correlation IDs** — The causation/correlation ID pattern enables end-to-end tracing across bounded contexts.
8. **Phased MVP with clear scope boundaries** — The explicit "In Scope / Out of Scope" definition reduces scope creep risk.

---

## 7. Prioritized Remediation Plan

| Priority | Issue | Effort | Sprint |
|----------|-------|--------|--------|
| P0 | 1.1 SQL Injection in BaseRepository | 4h | Sprint 1 |
| P0 | 1.2 Audit fire-and-forget | 8h | Sprint 1 |
| P0 | 1.3 RLS on users table | 6h | Sprint 1 |
| P0 | 1.4 FRONTEND_URL validation | 2h | Sprint 1 |
| P0 | 1.5 JWT in localStorage | 16h | Sprint 1–2 |
| P1 | 2.1 EventBus single-process | 16h | Sprint 2 |
| P1 | 2.2 Optimistic concurrency columns | 8h | Sprint 2 |
| P1 | 2.3 Missing deliverables table | 4h | Sprint 1 |
| P1 | 2.4 Audit log partitioning conflict | 4h | Sprint 2 |
| P1 | 2.5 Typo in document_approvals index | 0.5h | Sprint 1 |
| P1 | 2.6 Missing updated_at triggers | 2h | Sprint 1 |
| P1 | 2.7 Number generation race conditions | 8h | Sprint 2 |
| P1 | 2.8 set_config tenant leak | 1h | Sprint 1 |
| P1 | 2.9 Nginx files without auth | 4h | Sprint 2 |
| P1 | 2.10 Event handler error handling | 4h | Sprint 2 |
| P1 | 2.11 domain_events missing RLS | 1h | Sprint 1 |

**Estimated total remediation:** ~80 hours across Sprints 1–2 (before Alpha release at Week 12 per the MVP timeline).

---

## 8. Verdict

**Overall Assessment: 🟡 CONDITIONAL PASS — Architecture is sound, but P0 issues must be resolved before any deployment.**

The architecture is well-designed with strong DDD alignment, comprehensive ISO 9001 mapping, and thoughtful dependency management. The critical issues are implementation-level bugs and security gaps in the sample code, not fundamental design flaws. Once the P0 and P1 issues are remediated, this system is ready for MVP development.

**Recommended next step:** Schedule a remediation sprint (1–2 weeks) to address all P0 issues before starting Phase 1 implementation. P1 issues can be addressed in parallel with Phase 1 development.
