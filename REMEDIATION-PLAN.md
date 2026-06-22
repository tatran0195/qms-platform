# QMS Platform — Remediation Plan

**Companion to:** AUDIT-REPORT.md  
**Date:** 2026-06-21  
**Constraint:** All suggested packages are free for commercial use (MIT / Apache-2.0 / BSD)  
**Infrastructure:** Podman replaces Docker throughout

---

## 0. Podman Migration (Cross-Cutting)

All Docker references across the SAD are replaced with Podman equivalents. Key changes:

| Docker Concept | Podman Equivalent | Notes |
|---|---|---|
| `docker compose up` | `podman compose up` | Podman Compose is CLI-compatible |
| `docker build` | `podman build` | Same Dockerfile syntax, Buildah backend |
| `docker push` | `podman push` | Same registry API |
| Docker daemon | No daemon | Podman is daemonless, fork-exec model |
| Root daemon | Rootless by default | Security benefit — no root escalation path |
| `docker-compose.yml` | `compose.yml` | Same YAML spec; Podman Compose reads it natively |
| Docker Desktop | Podman Desktop (optional) | Free, cross-platform |
| `.dockerignore` | `.containerignore` | Same syntax; both names work |
| `Dockerfile` | `Containerfile` | Same syntax; both names work |

**Recommended toolchain:**

| Tool | License | Purpose |
|---|---|---|
| **Podman** ≥ 5.x | Apache-2.0 | Container runtime (daemonless, rootless) |
| **Podman Compose** | GPL-2.0 (Podman itself is Apache-2.0) | `podman compose` subcommand (built-in since Podman 3+) |
| **Buildah** | Apache-2.0 | OCI image builds (used under the hood by `podman build`) |
| **Skopeo** | Apache-2.0 | Image inspection / copy between registries |

> **Important:** Podman Compose is CLI-compatible with Docker Compose v2 for the YAML spec used in this SAD (`version: '3.8'`, service definitions, volumes, networks). No YAML changes are required. Only scripts and CI pipelines need `docker` → `podman` substitution.

---

## 1. P0 Remediations

---

### 1.1 SQL Injection in BaseRepository

**Root Cause:** `Object.keys(data)` interpolated raw into SQL strings.

**Fix: Replace raw query builder with Kysely**

[Kysely](https://kysely.dev/) (MIT) is a type-safe SQL query builder for TypeScript. It treats column names as part of the type system, making injection impossible by construction.

```bash
pnpm add kysely
pnpm add pg            # already present
```

**Before (vulnerable):**
```typescript
async update(client: PoolClient, id: string, data: Partial<T>): Promise<T | null> {
  const keys = Object.keys(data);       // ← injection vector
  const setClause = keys.map((key, i) => `${key} = $${i + 1}`).join(', ');
  const query = `UPDATE ${this.tableName} SET ${setClause} WHERE id = $${keys.length + 1} RETURNING *`;
  const result = await client.query(query, [...Object.values(data), id]);
  return result.rows[0] || null;
}
```

**After (safe):**
```typescript
// infrastructure/database/db.ts
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';

export const db = new Kysely<Database>({
  dialect: new PostgresDialect({
    pool: new Pool({ connectionString: process.env.DATABASE_URL }),
  }),
});

// Type definition generated from schema or hand-written
export interface Database {
  documents: DocumentTable;
  document_versions: DocumentVersionTable;
  tasks: TaskTable;
  // ... all tables
}

// modules/documents/documents.repository.ts
import { db } from '../../infrastructure/database/db';

export class DocumentRepository {
  async update(id: string, data: UpdateDocumentInput) {
    // Kysely compiles to parameterized SQL — column names come from
    // TypeScript type definitions, not from runtime object keys.
    return db
      .updateTable('documents')
      .set({
        title: data.title,
        description: data.description,
        status: data.status,
        updatedBy: data.updatedBy,
      })
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
  }

  async create(data: CreateDocumentInput) {
    return db
      .insertInto('documents')
      .values({
        tenantId: data.tenantId,
        title: data.title,
        status: 'draft',
        currentVersion: 0,
        createdBy: data.createdBy,
      })
      .returningAll()
      .executeTakeFirst();
  }
}
```

**Transaction support:**
```typescript
await db.transaction().execute(async (trx) => {
  const doc = await trx
    .insertInto('documents')
    .values({ /* ... */ })
    .returningAll()
    .executeTakeFirst();

  await trx
    .insertInto('document_versions')
    .values({ documentId: doc.id, /* ... */ })
    .execute();

  await auditService.log(trx, { /* ... */ }); // trx passed through
});
```

**Kysely benefits for this SAD:**
- Column names are compile-time checked — typos and injection impossible
- RLS-aware: works with `set_config` the same as raw `pg`
- Plugin: `kysely-plugin-rls` can auto-inject tenant context
- Migration tool: `kysely-uml` can generate types from the existing SQL schema
- Zero runtime overhead — compiles to the same parameterized SQL you'd write by hand

**If Kysely is too large a change for MVP:** a minimal fix is column whitelisting:
```typescript
// Quick-fix alternative (not as robust as Kysely)
private static ALLOWED_COLUMNS: Record<string, string[]> = {
  documents: ['title', 'description', 'status', 'owner_id', 'reviewer_id',
              'approver_id', 'effective_date', 'review_due_date', 'tags',
              'updated_by', 'workflow_instance_id'],
  tasks: ['title', 'description', 'status', 'priority', 'assignee_id',
          'estimated_hours', 'actual_hours', 'due_date', 'tags', 'updated_by'],
  // ... per table
};

async update(client: PoolClient, id: string, data: Partial<T>): Promise<T | null> {
  const allowed = BaseRepository.ALLOWED_COLUMNS[this.tableName] || [];
  const keys = Object.keys(data).filter(k => allowed.includes(k));
  if (keys.length === 0) return null;
  const values = keys.map(k => (data as any)[k]);
  const setClause = keys.map((key, i) => `${key} = $${i + 1}`).join(', ');
  const query = `UPDATE ${this.tableName} SET ${setClause}, updated_at = NOW() WHERE id = $${keys.length + 1} RETURNING *`;
  const result = await client.query(query, [...values, id]);
  return result.rows[0] || null;
}
```

---

### 1.2 Audit Log Fire-and-Forget → Transactional Write

**Root Cause:** `setImmediate()` detaches audit writes from the request lifecycle.

**Fix:** Write audit records inside the same database transaction as the business operation. The middleware becomes a context-setter only; persistence happens in the service layer.

```typescript
// shared/middleware/audit.middleware.ts  (REVISED)
export const auditMiddleware = async (ctx: Context, next: Next) => {
  const correlationId = uuidv4();
  ctx.set('correlationId', correlationId);
  ctx.set('auditStartTime', Date.now());

  await next();

  // Middleware does NOT write to the database.
  // It only records metadata for the service layer to use.
  // Services that don't use AuditService explicitly will have
  // a lightweight HTTP-level log written by the error handler.
  const method = ctx.req.method;
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    ctx.set('auditMeta', {
      method,
      path: ctx.req.path,
      statusCode: ctx.res.status,
      durationMs: Date.now() - ctx.get('auditStartTime'),
      userIp: ctx.req.header('x-forwarded-for') || ctx.req.header('x-real-ip'),
      userAgent: ctx.req.header('user-agent'),
    });
  }
};
```

```typescript
// modules/audit/audit.service.ts  (REVISED)
import { Kysely } from 'kysely'; // or PoolClient from pg

export class AuditService {
  /**
   * MUST be called inside a db.transaction() block.
   * The trx parameter guarantees atomicity with the business operation.
   */
  async log(trx: any, record: AuditLogInput): Promise<void> {
    const signature = this.signRecord(record);

    await trx
      .insertInto('audit_log')
      .values({
        tenantId: record.tenantId,
        entityType: record.entityType,
        entityId: record.entityId,
        action: record.action,
        userId: record.userId,
        userIp: record.userIp,
        userAgent: record.userAgent,
        previousState: record.previousState ? JSON.stringify(record.previousState) : null,
        currentState: record.currentState ? JSON.stringify(record.currentState) : null,
        changedFields: record.changedFields || [],
        description: record.description,
        correlationId: record.correlationId,
        signature,
        metadata: record.metadata || {},
      })
      .execute();

    // AFTER the transaction commits, publish domain event
    // (this is safe — EventBus is fire-and-forget for notifications,
    //  not for audit persistence)
  }

  private signRecord(record: AuditLogInput): string {
    const data = JSON.stringify({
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
}
```

```typescript
// Usage in DocumentService — audit is in the same transaction
async submitForReview(ctx: Context, documentId: string) {
  return db.transaction().execute(async (trx) => {
    const doc = await this.repo.findById(trx, documentId);
    const previousState = { status: doc.status };

    // ... business logic ...
    const updated = await this.repo.update(trx, documentId, {
      status: 'in_review',
      workflowInstanceId: workflowInstance.id,
    });

    // Audit written IN the transaction — if the transaction rolls back,
    // the audit record rolls back too (correct: no false audit trail)
    await this.audit.log(trx, {
      entityType: 'document',
      entityId: documentId,
      action: 'transition',
      userId: ctx.get('user').id,
      previousState,
      currentState: { status: 'in_review' },
      changedFields: ['status', 'workflow_instance_id'],
      correlationId: ctx.get('correlationId'),
    });

    return updated;
  });
  // AFTER commit: publish events for notifications, Socket.IO, etc.
}
```

**What about non-mutating paths that still need audit?**  
Add a post-commit lightweight log (method/path/status only) in the error handler — this is diagnostic, not compliance-critical, and can use fire-and-forget safely.

---

### 1.3 RLS on `users` Table — Security Barrier View

**Root Cause:** `users` has no `tenant_id`, so the standard RLS policy cannot apply.

**Fix:** Create a security-barrier view that exposes only the users visible to the current tenant.

```sql
-- database/migrations/044b_create_tenant_users_view.sql

-- 1. Do NOT enable RLS on the base `users` table
--    (it's a global table — users exist across tenants)
--    Remove from the RLS enablement list in 044_create_rls_policies.sql

-- 2. Create a security-barrier view for tenant-scoped user access
CREATE VIEW qms.tenant_users WITH (security_barrier = true) AS
SELECT
  u.id,
  u.email,
  u.username,
  u.display_name,
  u.avatar_url,
  u.department,
  u.job_title,
  u.employee_id,
  u.phone,
  u.status,
  u.last_login_at,
  u.created_at,
  u.updated_at,
  utm.tenant_id,
  utm.role_id,
  utm.is_default
FROM qms.users u
INNER JOIN qms.user_tenant_mappings utm ON u.id = utm.user_id
WHERE utm.tenant_id = current_setting('app.current_tenant_id')::UUID;

-- 3. Enable RLS on the view (yes, RLS works on security_barrier views)
ALTER VIEW qms.tenant_users SET (security_barrier = true);
-- RLS policy is implicit via the WHERE clause in the view definition,
-- which is evaluated before any user-supplied WHERE conditions
-- thanks to security_barrier = true.

-- 4. Grant access to app role
GRANT SELECT ON qms.tenant_users TO qms_app_role;

-- 5. Revoke direct SELECT on qms.users from app role
REVOKE SELECT ON qms.users FROM qms_app_role;

COMMENT ON VIEW qms.tenant_users IS
  'Security-barrier view: exposes only users belonging to the current tenant via RLS context';
```

**Usage in the application:**
```typescript
// Replace all direct `users` table queries with `tenant_users`
async findUsersInTenant(trx: any, filters: UserFilters) {
  return trx
    .selectFrom('tenant_users')  // ← view, not raw table
    .where('tenant_id', '=', currentTenantId)
    .selectAll()
    .execute();
}
```

**For login (no tenant context yet):**
```sql
-- Login queries use the base `users` table directly
-- (only the auth module needs this — keep it in a separate code path)
SELECT * FROM qms.users WHERE email = $1;
```

---

### 1.4 FRONTEND_URL Validation

**Root Cause:** No validation prevents wildcard or localhost in production.

**Fix:**
```typescript
// config/index.ts
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string().url(),
  DATABASE_POOL_SIZE: z.coerce.number().default(10),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRY: z.string().default('24h'),
  REDIS_URL: z.string().optional(),
  STORAGE_PATH: z.string().default('./storage'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),

  FRONTEND_URL: z.string().url()
    .refine(url => !url.includes('*'), {
      message: 'FRONTEND_URL must never contain a wildcard (*)',
    })
    .refine(url => {
      if (process.env.NODE_ENV === 'production') {
        const parsed = new URL(url);
        return parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1';
      }
      return true;
    }, {
      message: 'FRONTEND_URL must not point to localhost in production',
    })
    .default('http://localhost:5173'),

  AUDIT_SECRET_KEY: z.string().min(32, 'AUDIT_SECRET_KEY must be at least 32 characters'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
});

export const config = envSchema.parse(process.env);
```

---

### 1.5 JWT in localStorage → httpOnly Cookie + CSRF Protection

**Root Cause:** `localStorage` is fully accessible to JavaScript, enabling token theft via XSS.

**Fix:** Move tokens to httpOnly cookies with CSRF protection.

**Package:** [csrf-csrf](https://github.com/Psifi-Solutions/csrf-csrf) (MIT) — double-submit cookie CSRF protection, works with httpOnly cookies.

**Backend — Set cookies on login:**
```typescript
// modules/auth/auth.service.ts
import { sign } from 'hono/utils/jwt/jwt';

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 24 * 60 * 60, // 24h for access token
};

async login(ctx: Context, input: LoginInput) {
  const user = await this.verifyCredentials(input);
  const accessToken = await sign(
    { sub: user.id, tenant: user.tenantSlug, roles: user.roles, exp: /* ... */ },
    process.env.JWT_SECRET!
  );
  const refreshToken = await sign(
    { sub: user.id, type: 'refresh', exp: /* 7 days */ },
    process.env.JWT_SECRET!
  );

  // Set httpOnly cookies — NOT accessible to JavaScript
  setCookie(ctx, 'access_token', accessToken, COOKIE_OPTIONS);
  setCookie(ctx, 'refresh_token', refreshToken, {
    ...COOKIE_OPTIONS,
    maxAge: 7 * 24 * 60 * 60, // 7 days
    path: '/api/v1/auth/refresh', // only sent on refresh requests
  });

  return { user, tenant: user.tenantSlug };
}
```

**Backend — Read token from cookie:**
```typescript
// shared/middleware/auth.middleware.ts
export const authMiddleware = async (ctx: Context, next: Next) => {
  // Try cookie first (preferred), fall back to Authorization header
  // (header support retained for API-only consumers / Postman)
  const token =
    getCookie(ctx, 'access_token') ||
    ctx.req.header('Authorization')?.replace('Bearer ', '');

  if (!token) {
    return ctx.json({ success: false, error: { code: 'AUTH_001', message: 'No token' } }, 401);
  }

  try {
    const payload = await verify(token, process.env.JWT_SECRET!);
    ctx.set('user', payload);
    await next();
  } catch {
    return ctx.json({ success: false, error: { code: 'AUTH_001', message: 'Invalid token' } }, 401);
  }
};
```

**Backend — CSRF protection for browser requests:**
```typescript
// shared/middleware/csrf.middleware.ts
import { doubleCsrf } from 'csrf-csrf';

const { generateToken, doubleCsrfProtection } = doubleCsrf({
  getSecret: () => process.env.CSRF_SECRET!,
  cookieName: '__Host-csrf',
  cookieOptions: {
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
    httpOnly: true,       // not readable by JS
    signed: true,
  },
  size: 64,
  ignoredMethods: ['GET', 'HEAD', 'OPTIONS'],  // state-changing only
});

export { generateToken, doubleCsrfProtection };
```

```typescript
// app.ts — apply CSRF after auth
app.use('/api/v1/auth/login', async (ctx, next) => {
  // Generate CSRF token on login response
  await next();
  const csrfToken = generateToken(ctx.req, ctx.res);
  setCookie(ctx, '__Host-csrf', csrfToken, { /* ... */ });
});
app.use('/api/v1/*', doubleCsrfProtection); // enforces CSRF on all mutating routes
```

**Frontend — No more manual token management:**
```typescript
// api/client.ts  (REVISED)
import { hc } from 'hono/client';
import type { AppType } from '../../../apps/api/src/app';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Credentials: 'include' sends cookies automatically — no manual header management
const client = hc<AppType>(API_URL, {
  init: {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      // CSRF token read from meta tag or cookie (depends on strategy)
    },
  },
});

// CSRF token: read from cookie set by server, attach to request header
// (csrf-csrf's double-submit pattern: cookie + header must match)
async function getCsrfToken(): Promise<string> {
  // Read from the __Host-csrf cookie (set during login)
  const match = document.cookie.match(/__Host-csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}

// Custom fetch that injects CSRF token on mutating requests
const csrfFetch: typeof fetch = async (input, init) => {
  const method = (init?.method || 'GET').toUpperCase();
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    const csrfToken = await getCsrfToken();
    init = {
      ...init,
      headers: {
        ...init?.headers,
        'x-csrf-token': csrfToken,
      },
    };
  }
  return fetch(input, init);
};

const client = hc<AppType>(API_URL, {
  fetch: csrfFetch,
  init: { credentials: 'include' },
});

export { client };
```

**Frontend — Auth state from context, not localStorage:**
```typescript
// hooks/useAuth.ts  (REVISED)
// Auth state comes from a /auth/me endpoint, not from decoding a stored token
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const { data: user, isLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: () => client.api.v1.auth.me.$get().then(r => r.json()),
    retry: false,
    staleTime: 1000 * 60 * 5,
  });

  return (
    <AuthContext.Provider value={{ user, isLoading, isAuthenticated: !!user?.data }}>
      {children}
    </AuthContext.Provider>
  );
}
```

**Socket.IO — cookie-based auth:**
```typescript
// infrastructure/socket/socket.ts  (REVISED)
io.use((socket, next) => {
  // Read token from handshake cookie (sent automatically by browser)
  const cookie = socket.handshake.headers.cookie;
  const token = parseCookie(cookie)?.access_token;

  if (!token) return next(new Error('Authentication required'));
  try {
    const user = verifyToken(token);
    socket.data.user = user;
    next();
  } catch {
    next(new Error('Invalid token'));
  }
});
```

---

## 2. P1 Remediations

---

### 2.1 EventBus Single-Process → Redis Pub/Sub via BullMQ

**Package:** [BullMQ](https://github.com/taskforcesh/bullmq) (MIT) — Redis-backed job/event queue.

```bash
pnpm add bullmq ioredis
```

**Architecture:**
```
Service A (any replica)
  → publishes event to Redis Pub/Sub channel
  → all replicas subscribed receive the event
  → each replica's handlers process locally
  → Socket.IO broadcast happens on the replica connected to the user
```

```typescript
// infrastructure/event-bus/redis-event-bus.ts
import { Redis } from 'ioredis';
import { v4 as uuidv4 } from 'uuid';

export class RedisEventBus {
  private publisher: Redis;
  private subscriber: Redis;
  private handlers = new Map<string, EventHandler[]>();

  constructor(redisUrl: string) {
    this.publisher = new Redis(redisUrl);
    this.subscriber = new Redis(redisUrl);

    this.subscriber.subscribe('qms:events');
    this.subscriber.on('message', (channel, message) => {
      if (channel === 'qms:events') {
        const event = JSON.parse(message);
        this.dispatchLocally(event);
      }
    });
  }

  async publish(event: DomainEvent): Promise<void> {
    // 1. Store in event store (within caller's transaction)
    //    — caller is responsible for this
    // 2. Publish to Redis
    await this.publisher.publish(
      'qms:events',
      JSON.stringify({
        ...event,
        _publishedAt: new Date().toISOString(),
      })
    );
  }

  subscribe(eventType: string, handler: EventHandler): void {
    const handlers = this.handlers.get(eventType) || [];
    handlers.push(handler);
    this.handlers.set(eventType, handlers);
  }

  private async dispatchLocally(event: DomainEvent): Promise<void> {
    // Exact match
    const exactHandlers = this.handlers.get(event.type) || [];
    // Wildcard match (e.g., 'document:*')
    const [prefix] = event.type.split(':');
    const wildcardHandlers = this.handlers.get(`${prefix}:*`) || [];

    const allHandlers = [...exactHandlers, ...wildcardHandlers];

    for (const handler of allHandlers) {
      try {
        await handler(event);
      } catch (err) {
        console.error(`Event handler failed for ${event.type}:`, err);
        // Don't crash — other handlers still need to run
      }
    }
  }
}

// Singleton
export const eventBus = new RedisEventBus(process.env.REDIS_URL || 'redis://localhost:6379');
```

**Why BullMQ for background jobs (separate from events):**

For fire-and-forget work that doesn't need to be in the same transaction (email sending, report generation, etc.), use BullMQ workers:

```typescript
// infrastructure/jobs/email-queue.ts
import { Queue, Worker } from 'bullmq';

export const emailQueue = new Queue('qms:emails', {
  connection: new Redis(process.env.REDIS_URL!),
});

// Worker runs on any API replica
const emailWorker = new Worker('qms:emails', async (job) => {
  await sendEmail(job.data);
}, {
  connection: new Redis(process.env.REDIS_URL!),
  concurrency: 5,
});
```

---

### 2.2 Optimistic Concurrency — Add Version Columns

**Fix:** Add `version` column to all aggregate-root tables.

```sql
-- database/migrations/051_add_optimistic_locking.sql

-- Add version column to all aggregate roots
ALTER TABLE qms.documents ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.document_categories ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.projects ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.tasks ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.capas ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.non_conformances ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.audits ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.training_programs ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.articles ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.workflow_definitions ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.workflow_instances ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.tenants ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.roles ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
ALTER TABLE qms.users ADD COLUMN version INTEGER NOT NULL DEFAULT 1;
```

**Kysely repository pattern:**
```typescript
// modules/documents/documents.repository.ts
async update(id: string, expectedVersion: number, data: UpdateDocumentInput) {
  const result = await db
    .updateTable('documents')
    .set({
      ...data,
      version: expectedVersion + 1, // increment
    })
    .where('id', '=', id)
    .where('version', '=', expectedVersion) // optimistic lock
    .returningAll()
    .executeTakeFirst();

  if (!result) {
    throw new ConcurrencyError(
      `Document ${id} was modified by another user. ` +
      `Expected version ${expectedVersion}, but it has been updated.`
    );
  }

  return result;
}
```

```typescript
// shared/utils/app-error.ts
export class ConcurrencyError extends AppError {
  constructor(message: string) {
    super(message, 409, 'CONCURRENCY_001');
  }
}
```

**Frontend handling:**
```typescript
// On 409 Conflict, refetch the latest version and let the user merge
export function useUpdateDocument() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: documentsApi.update,
    onError: (error) => {
      if (error.code === 'CONCURRENCY_001') {
        // Show conflict dialog: "This was modified by another user. Refresh?"
        showConflictNotification(error.message);
        queryClient.invalidateQueries({ queryKey: ['documents'] });
      }
    },
  });
}
```

---

### 2.3 Missing `deliverables` Table

```sql
-- database/migrations/052_create_project_deliverables.sql

CREATE TABLE qms.project_deliverables (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id       UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  project_id      UUID NOT NULL REFERENCES qms.projects(id) ON DELETE CASCADE,
  name            VARCHAR(500) NOT NULL,
  description     TEXT,
  deliverable_type VARCHAR(50) CHECK (deliverable_type IN (
    'cae_report', 'analysis_result', 'source_code', 'test_report',
    'design_document', 'presentation', 'other'
  )),
  status          VARCHAR(30) NOT NULL DEFAULT 'pending'
                  CHECK (status IN ('pending', 'in_progress', 'under_review', 'approved', 'delivered', 'rejected')),
  owner_id        UUID REFERENCES qms.users(id),
  due_date        DATE,
  completed_date  DATE,
  review_notes    TEXT,
  document_id     UUID REFERENCES qms.documents(id),
  tags            TEXT[] NOT NULL DEFAULT '{}',
  metadata        JSONB NOT NULL DEFAULT '{}',
  version         INTEGER NOT NULL DEFAULT 1,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by      UUID REFERENCES qms.users(id),
  updated_by      UUID REFERENCES qms.users(id)
);

CREATE INDEX idx_deliverables_tenant ON qms.project_deliverables(tenant_id);
CREATE INDEX idx_deliverables_project ON qms.project_deliverables(project_id);
CREATE INDEX idx_deliverables_status ON qms.project_deliverables(status);
CREATE INDEX idx_deliverables_owner ON qms.project_deliverables(owner_id);
```

---

### 2.4 Audit Log Partitioning — Fix the DDL

```sql
-- database/migrations/041_create_audit_log.sql  (REVISED)
-- Define as partitioned table from the start

CREATE TABLE qms.audit_log (
  id              BIGINT GENERATED ALWAYS AS IDENTITY,
  tenant_id       UUID NOT NULL REFERENCES qms.tenants(id),
  entity_type     VARCHAR(100) NOT NULL,
  entity_id       UUID NOT NULL,
  action          VARCHAR(30) NOT NULL CHECK (action IN (
    'create', 'update', 'delete', 'approve', 'reject', 'assign', 'unassign',
    'publish', 'archive', 'restore', 'transition', 'comment', 'upload',
    'login', 'logout', 'permission_change', 'role_change'
  )),
  user_id         UUID REFERENCES qms.users(id),
  user_ip         INET,
  user_agent      VARCHAR(500),
  previous_state  JSONB,
  current_state   JSONB,
  changed_fields  TEXT[],
  description     TEXT,
  correlation_id  UUID,
  metadata        JSONB NOT NULL DEFAULT '{}',
  signature       VARCHAR(255),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Create initial partitions (3 months of history + 6 months forward)
-- Run as part of migration; future partitions created by cron job
CREATE TABLE qms.audit_log_2026_04 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-04-01') TO ('2026-05-01');
CREATE TABLE qms.audit_log_2026_05 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-05-01') TO ('2026-06-01');
CREATE TABLE qms.audit_log_2026_06 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-06-01') TO ('2026-07-01');
CREATE TABLE qms.audit_log_2026_07 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-07-01') TO ('2026-08-01');
CREATE TABLE qms.audit_log_2026_08 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-08-01') TO ('2026-09-01');
CREATE TABLE qms.audit_log_2026_09 PARTITION OF qms.audit_log
  FOR VALUES FROM ('2026-09-01') TO ('2026-10-01');
CREATE TABLE qms.audit_log_default PARTITION OF qms.audit_log DEFAULT;

-- Indexes (created per partition automatically)
CREATE INDEX idx_audit_log_tenant ON qms.audit_log(tenant_id);
CREATE INDEX idx_audit_log_entity ON qms.audit_log(entity_type, entity_id);
CREATE INDEX idx_audit_log_action ON qms.audit_log(action);
CREATE INDEX idx_audit_log_user ON qms.audit_log(user_id);
CREATE INDEX idx_audit_log_created ON qms.audit_log(created_at DESC);

-- Automated monthly partition creation via pg_cron or application cron
-- See 13-DATABASE-MIGRATION for the function
```

**Auto-create future partitions:**
```sql
-- database/migrations/053_create_partition_manager.sql

-- Requires pg_cron extension (available in PostgreSQL 18)
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Function to create next month's partition
CREATE OR REPLACE FUNCTION qms.create_next_audit_partition()
RETURNS void AS $$
DECLARE
  next_month DATE := date_trunc('month', NOW() + INTERVAL '1 month');
  month_after DATE := date_trunc('month', NOW() + INTERVAL '2 months');
  partition_name TEXT := 'audit_log_' || to_char(next_month, 'YYYY_MM');
BEGIN
  EXECUTE format(
    'CREATE TABLE IF NOT EXISTS qms.%I PARTITION OF qms.audit_log FOR VALUES FROM (%L) TO (%L)',
    partition_name, next_month, month_after
  );
END;
$$ LANGUAGE plpgsql;

-- Schedule: run on the 1st of each month at 00:01
SELECT cron.schedule(
  'create-audit-partition',
  '1 0 1 * *',
  $$SELECT qms.create_next_audit_partition()$$
);
```

---

### 2.5 Typo Fix — document_approvals Index

```sql
-- database/migrations/054_fix_approvals_index.sql

DROP INDEX IF EXISTS qms.idx_doc_approvals_reviewer;
CREATE INDEX idx_doc_approvals_reviewer ON qms.document_approvals(reviewer_id);
```

---

### 2.6 Missing updated_at Triggers — Complete List

```sql
-- database/migrations/046_create_triggers.sql  (REVISED)

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION qms.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- COMPLETE list of all tables with updated_at columns
DO $$
DECLARE
  tables text[] := ARRAY[
    'tenants',
    'users',
    'roles',
    'document_categories',
    'documents',
    'document_approvals',
    'document_reviews',
    'project_types',
    'projects',
    'milestones',
    'tasks',
    'task_comments',
    'task_time_entries',
    'capas',
    'capa_actions',
    'non_conformances',
    'audits',
    'audit_checklists',
    'audit_findings',
    'training_programs',
    'training_modules',
    'training_records',
    'user_competencies',
    'competencies',
    'competency_matrix',
    'kb_categories',
    'articles',
    'article_comments',
    'workflow_definitions',
    'workflow_instances'
  ];
  tbl text;
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format(
      'CREATE TRIGGER set_updated_at BEFORE UPDATE ON qms.%I
       FOR EACH ROW EXECUTE FUNCTION qms.update_updated_at_column()',
      tbl
    );
  END LOOP;
END $$;
```

---

### 2.7 Number Generation Race Conditions → PostgreSQL Sequences

**Fix:** Use a `SEQUENCE` per category per tenant. This is atomic and race-free.

```sql
-- database/migrations/055_create_number_sequences.sql

-- Create a registry of sequences
CREATE TABLE qms.number_sequences (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  tenant_id   UUID NOT NULL REFERENCES qms.tenants(id) ON DELETE CASCADE,
  sequence_key VARCHAR(100) NOT NULL,  -- e.g., 'DOC-SOP', 'PRJ', 'CAR'
  prefix      VARCHAR(20) NOT NULL,
  current_val INTEGER NOT NULL DEFAULT 0,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_number_sequence UNIQUE (tenant_id, sequence_key)
);

-- Atomic next-value function (uses row-level lock)
CREATE OR REPLACE FUNCTION qms.next_sequence_value(
  p_tenant_id UUID,
  p_sequence_key VARCHAR,
  p_prefix VARCHAR DEFAULT ''
) RETURNS VARCHAR AS $$
DECLARE
  v_next INTEGER;
  v_prefix VARCHAR;
  v_year INTEGER;
BEGIN
  v_year := EXTRACT(YEAR FROM NOW());
  v_prefix := COALESCE(p_prefix, '');

  INSERT INTO qms.number_sequences (tenant_id, sequence_key, prefix, current_val)
  VALUES (p_tenant_id, p_sequence_key, v_prefix, 1)
  ON CONFLICT (tenant_id, sequence_key)
  DO UPDATE SET current_val = qms.number_sequences.current_val + 1
  RETURNING current_val INTO v_next;

  RETURN v_prefix || '-' || v_year || '-' || LPAD(v_next::text, 4, '0');
END;
$$ LANGUAGE plpgsql;
```

**Usage:**
```sql
-- Generate document number
SELECT qms.next_sequence_value(
  'tenant-uuid-here',
  'DOC-SOP',
  'SOP'
);
-- Returns: SOP-2026-0001

-- Generate project number
SELECT qms.next_sequence_value(
  'tenant-uuid-here',
  'PRJ',
  'PRJ'
);
-- Returns: PRJ-2026-0001
```

**This replaces all three `generate_*_number()` functions** from migration 047 with a single, atomic, race-free function. The `INSERT ... ON CONFLICT DO UPDATE` is an "upsert" that atomically increments the counter under a row lock.

---

### 2.8 set_config Tenant Leak → Use `true` for is_local

```sql
-- database/migrations/056_fix_set_config_isolation.sql

-- Replace the function
CREATE OR REPLACE FUNCTION qms.set_current_tenant(p_tenant_id UUID)
RETURNS void AS $$
BEGIN
  -- true = transaction-local setting
  -- Automatically resets when the transaction ends,
  -- preventing cross-request leakage in connection pools.
  PERFORM set_config('app.current_tenant_id', p_tenant_id::text, true);
END;
$$ LANGUAGE plpgsql;
```

**Also update the tenant middleware:**
```typescript
// shared/middleware/tenant.middleware.ts
export const tenantMiddleware = async (ctx: Context, next: Next) => {
  const tenantSlug = ctx.req.header('X-Tenant-ID') || ctx.get('user')?.tenant;

  if (!tenantSlug) {
    return ctx.json({ success: false, error: { code: 'TENANT_001', message: 'Tenant not specified' } }, 400);
  }

  const tenant = await db
    .selectFrom('tenants')
    .where('slug', '=', tenantSlug)
    .selectAll()
    .executeTakeFirst();

  if (!tenant) {
    return ctx.json({ success: false, error: { code: 'TENANT_001', message: 'Tenant not found' } }, 404);
  }

  // Set RLS context — transaction-scoped
  await db.raw(`SELECT qms.set_current_tenant('${tenant.id}')`).execute();

  ctx.set('tenant', tenant);
  await next();
};
```

---

### 2.9 Nginx Files Without Auth → Remove Direct File Serving

**Fix:** Remove the `/files/` location block entirely. All file access goes through the API.

```nginx
# docker/nginx/nginx.conf  (REVISED)

upstream api_backend {
  server api:3000;
}

server {
  listen 80;
  server_name qms.company.com;
  return 301 https://$server_name$request_uri;
}

server {
  listen 443 ssl http2;
  server_name qms.company.com;

  ssl_certificate /etc/nginx/ssl/cert.pem;
  ssl_certificate_key /etc/nginx/ssl/key.pem;
  ssl_protocols TLSv1.2 TLSv1.3;
  ssl_ciphers HIGH:!aNULL:!MD5;

  # Security headers
  add_header X-Frame-Options DENY always;
  add_header X-Content-Type-Options nosniff always;
  add_header X-XSS-Protection "1; mode=block" always;
  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'" always;

  # Static files (React build)
  location / {
    root /usr/share/nginx/html;
    try_files $uri $uri/ /index.html;
  }

  # API proxy — ALL file downloads go through here
  location /api/ {
    proxy_pass http://api_backend;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    # File download support — allow large file responses
    proxy_buffering off;
    proxy_request_buffering off;
    client_max_body_size 100m;
  }

  # Socket.IO
  location /socket.io/ {
    proxy_pass http://api_backend;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection "upgrade";
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  }

  # Deny access to hidden files
  location ~ /\. {
    deny all;
  }

  # NO /files/ location — all file access through API
}
```

**API-side file download (already defined, just enforcing):**
```typescript
// The existing endpoint handles auth, RBAC, and audit logging
// GET /api/v1/documents/:id/attachments/:aid/download
```

---

### 2.10 Event Handler Error Handling

```typescript
// infrastructure/event-bus/redis-event-bus.ts  (addition)

private async dispatchLocally(event: DomainEvent): Promise<void> {
  const exactHandlers = this.handlers.get(event.type) || [];
  const [prefix] = event.type.split(':');
  const wildcardHandlers = this.handlers.get(`${prefix}:*`) || [];
  const allHandlers = [...exactHandlers, ...wildcardHandlers];

  const errors: Error[] = [];

  for (const handler of allHandlers) {
    try {
      await handler(event);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      errors.push(error);
      console.error(
        `[EventBus] Handler failed for event ${event.type}:`,
        error.message,
        { eventId: event.id, aggregateId: event.aggregateId }
      );
      // Continue processing other handlers — one failure shouldn't block others
    }
  }

  if (errors.length > 0) {
    // Optionally: push to a dead-letter queue for later retry
    await this.pushToDeadLetterQueue(event, errors);
  }
}

private async pushToDeadLetterQueue(event: DomainEvent, errors: Error[]): Promise<void> {
  // Use BullMQ dead-letter queue or a simple PostgreSQL table
  await db
    .insertInto('event_dead_letter_queue')
    .values({
      eventId: event.id,
      eventType: event.type,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      tenantId: event.tenantId,
      payload: JSON.stringify(event),
      errors: errors.map(e => e.message).join('; '),
      createdAt: new Date(),
    })
    .execute();
}
```

---

### 2.11 domain_events Missing RLS

```sql
-- Add to the tables array in migration 044_create_rls_policies.sql
-- (and add the RLS policy)

ALTER TABLE qms.domain_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_domain_events ON qms.domain_events
  USING (tenant_id = current_setting('app.current_tenant_id')::UUID);
```

---

## 3. P2 Remediations

---

### 3.1 Double Audit Logging — Single Source of Truth

**Decision:** Service-layer `AuditService` is the authoritative mechanism. Middleware becomes a request logger only.

| Mechanism | Scope | Writes to |
|---|---|---|
| `auditMiddleware` | HTTP request metadata (method, path, status, duration, IP) | `qms.request_log` (new lightweight table) |
| `AuditService` | Entity-level state changes (before/after, changed fields) | `qms.audit_log` (existing, compliance-critical) |

```sql
-- database/migrations/057_create_request_log.sql

CREATE TABLE qms.request_log (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id   UUID REFERENCES qms.tenants(id),
  user_id     UUID REFERENCES qms.users(id),
  method      VARCHAR(10) NOT NULL,
  path        VARCHAR(500) NOT NULL,
  status_code INTEGER NOT NULL,
  duration_ms INTEGER,
  user_ip     INET,
  request_id  UUID,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
) PARTITION BY RANGE (created_at);

-- This table is for observability, not compliance.
-- Retention: 90 days only.
-- Partition strategy: same as audit_log but shorter retention.
```

---

### 3.2 role_competencies.role_name → role_id FK

```sql
-- database/migrations/058_fix_role_competencies_fk.sql

ALTER TABLE qms.role_competencies
  DROP COLUMN role_name,
  ADD COLUMN role_id UUID NOT NULL REFERENCES qms.roles(id) ON DELETE CASCADE;

-- Update unique constraint
ALTER TABLE qms.role_competencies
  DROP CONSTRAINT uq_role_competency;

ALTER TABLE qms.role_competencies
  ADD CONSTRAINT uq_role_competency UNIQUE (competency_matrix_id, role_id, competency_id);
```

---

### 3.3 training_modules.content_type — Fix 'ojob'

```sql
-- database/migrations/059_fix_training_content_type.sql

ALTER TABLE qms.training_modules
  DROP CONSTRAINT training_modules_content_type_check;

ALTER TABLE qms.training_modules
  ADD CONSTRAINT training_modules_content_type_check
  CHECK (content_type IN ('document', 'video', 'quiz', 'workshop', 'on_the_job'));
```

---

### 3.4 document_versions.content Nullable → CHECK Constraint

```sql
-- database/migrations/060_add_doc_version_content_check.sql

ALTER TABLE qms.document_versions
  ADD CONSTRAINT chk_doc_version_content
  CHECK (content IS NOT NULL OR file_path IS NOT NULL);
```

---

### 3.5 competency_matrix Missing Tenant Index

```sql
-- database/migrations/061_add_missing_indexes.sql

CREATE INDEX idx_competency_matrix_tenant ON qms.competency_matrix(tenant_id);
CREATE INDEX idx_document_approvals_document ON qms.document_approvals(document_id);
-- Add any other missing tenant indexes found during review
```

---

### 3.6 Migration Tool → dbmate (SQL-First)

**Problem:** `node-pg-migrate` expects JS/TS migration files, but the SAD defines plain SQL files.

**Package:** [dbmate](https://github.com/amacneil/dbmate) (MIT) — a database migration tool that runs plain SQL files natively.

```bash
# Install (standalone binary, no Node.js dependency)
curl -fsSL -o /usr/local/bin/dbmate https://github.com/amacneil/dbmate/releases/latest/download/dbmate-linux-amd64
chmod +x /usr/local/bin/dbmate
```

**Why dbmate over node-pg-migrate:**
- Runs plain `.sql` files directly — matches the SAD's file convention
- Timestamp-based naming: `20260621000001_create_documents.sql`
- Supports up/down in a single file with a `-- migrate:down` separator
- Tracks migrations in a `schema_migrations` table
- Works with PostgreSQL, MySQL, SQLite — useful if the company ever adds another DB
- No Node.js dependency — can run in CI before `pnpm install`

**Migration file format:**
```sql
-- database/migrations/20260621000007_create_documents.sql

-- migrate:up
CREATE TABLE IF NOT EXISTS qms.documents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  -- ... (same as before)
);

CREATE INDEX idx_documents_tenant ON qms.documents(tenant_id);

-- migrate:down
DROP TABLE IF EXISTS qms.documents CASCADE;
```

**Commands:**
```bash
# Run all pending migrations
dbmate up

# Create a new migration
dbmate new add_document_retention_policy

# Rollback last migration
dbmate down

# Check status
dbmate status
```

**package.json scripts:**
```json
{
  "scripts": {
    "migrate": "dbmate up",
    "migrate:down": "dbmate down",
    "migrate:new": "dbmate new",
    "migrate:status": "dbmate status",
    "seed": "tsx scripts/seed.ts"
  }
}
```

---

### 3.7 Hono RPC Client Auto-Auth — Custom Fetch Wrapper

```typescript
// api/client.ts  (REVISED for cookie-based auth)
import { hc } from 'hono/client';
import type { AppType } from '../../../apps/api/src/app';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

// Custom fetch: auto-injects CSRF token on mutating requests
async function qmsFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const method = (init?.method || 'GET').toUpperCase();
  const isMutating = ['POST', 'PATCH', 'PUT', 'DELETE'].includes(method);

  const headers = new Headers(init?.headers);

  if (isMutating) {
    // CSRF token from cookie (double-submit pattern)
    const csrfMatch = document.cookie.match(/__Host-csrf=([^;]+)/);
    if (csrfMatch) {
      headers.set('x-csrf-token', decodeURIComponent(csrfMatch[1]));
    }
  }

  return fetch(input, {
    ...init,
    headers,
    credentials: 'include', // always send cookies
  });
}

export const client = hc<AppType>(API_URL, { fetch: qmsFetch });

// NO MORE getAuthHeaders() — cookies are sent automatically
// NO MORE localStorage.getItem('auth_token')
```

---

### 3.8 & 3.9 Align PostgreSQL Version Everywhere

```yaml
# compose.yml  (Podman Compose, single file for all environments)
# Replaces docker-compose.yml + docker-compose.prod.yml

version: '3.8'

services:
  postgres:
    image: postgres:18-alpine    # ← aligned across all environments
    # ... (same config)

  api:
    build:
      context: .
      dockerfile: Containerfile.api   # ← Podman naming convention
    # ... (same config)

  web:
    build:
      context: .
      dockerfile: Containerfile.web   # ← Podman naming convention
    # ... (same config)
```

**CI/CD (GitHub Actions):**
```yaml
# .github/workflows/ci-cd.yml
services:
  postgres:
    image: postgres:18-alpine    # ← aligned with dev and prod
    env:
      POSTGRES_DB: qms_test
      POSTGRES_USER: test_user
      POSTGRES_PASSWORD: test_password
```

---

### 3.10 Audit Log Export Pagination — pg-query-stream

**Package:** [pg-query-stream](https://github.com/brianc/node-pg-query-stream) (MIT) — streaming query results for large exports.

```bash
pnpm add pg-query-stream
```

```typescript
// modules/audit/audit-export.service.ts
import QueryStream from 'pg-query-stream';
import { pipeline } from 'stream/promises';
import { db } from '../../infrastructure/database/db';

export class AuditExportService {
  async exportCSV(ctx: Context, filters: AuditExportFilters): Promise<ReadableStream> {
    const whereClause = buildAuditWhereClause(filters);
    const query = new QueryStream(
      `SELECT al.id, al.entity_type, al.entity_id, al.action, al.description,
              u.display_name as user_name, u.email as user_email,
              al.user_ip, al.created_at, al.changed_fields
       FROM qms.audit_log al
       LEFT JOIN qms.users u ON al.user_id = u.id
       WHERE ${whereClause}
       ORDER BY al.created_at DESC`,
      [],
      { batchSize: 1000 } // stream in batches of 1000 rows
    );

    const stream = db.getPool().query(query);

    // Transform to CSV on the fly
    const csvTransform = new Transform({
      objectMode: true,
      transform(row, _, callback) {
        callback(null, formatCsvRow(row));
      },
    });

    return pipeline(stream, csvTransform);
  }
}
```

---

## 4. Podman-Specific Deployment Updates

### 4.1 Containerfile (Replaces Dockerfile)

```dockerfile
# Containerfile.api  (identical syntax to Dockerfile — Podman compatible)

FROM node:20-alpine AS builder

WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy workspace files
COPY package.json pnpm-workspace.yaml pnpm-lock.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/shared-types/package.json ./packages/shared-types/

# Install dependencies
RUN pnpm install --frozen-lockfile

# Copy source
COPY apps/api/src ./apps/api/src
COPY apps/api/tsconfig.json ./apps/api/tsconfig.json
COPY packages/shared-types/src ./packages/shared-types/src
COPY packages/shared-types/tsconfig.json ./packages/shared-types/tsconfig.json

# Build
RUN pnpm --filter @qms/api build

# Runtime stage
FROM node:20-alpine AS runtime

WORKDIR /app

RUN corepack enable && corepack prepare pnpm@latest --activate

COPY --from=builder /app/apps/api/dist ./dist
COPY --from=builder /app/apps/api/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules

RUN mkdir -p /app/storage

# Non-root user (Podman runs rootless by default — this is defense-in-depth)
RUN addgroup -g 1001 -S nodejs && \
    adduser -S nodejs -u 1001 -G nodejs
USER nodejs

EXPOSE 3000

CMD ["node", "dist/index.js"]
```

### 4.2 Podman Compose File

```yaml
# compose.yml  (Podman Compose compatible — same YAML spec as Docker Compose)

version: '3.8'

x-common-env: &common-env
  NODE_ENV: ${NODE_ENV:-development}

services:
  postgres:
    image: postgres:18-alpine
    environment:
      POSTGRES_DB: qms
      POSTGRES_USER: ${DB_USER:-qms_user}
      POSTGRES_PASSWORD: ${DB_PASSWORD:-qms_password_dev}
    ports:
      - "5432:5432"
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./database/migrations:/docker-entrypoint-initdb.d
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER:-qms_user}"]
      interval: 10s
      timeout: 5s
      retries: 5

  api:
    build:
      context: .
      dockerfile: Containerfile.api
    environment:
      <<: *common-env
      DATABASE_URL: postgresql://${DB_USER:-qms_user}:${DB_PASSWORD:-qms_password_dev}@postgres:5432/qms
      JWT_SECRET: ${JWT_SECRET:-dev-secret-change-in-production}
      FRONTEND_URL: ${FRONTEND_URL:-http://localhost:5173}
      STORAGE_PATH: /app/storage
      LOG_LEVEL: debug
      AUDIT_SECRET_KEY: ${AUDIT_SECRET_KEY:-dev-audit-secret-minimum-32-characters}
      REDIS_URL: redis://redis:6379
      CSRF_SECRET: ${CSRF_SECRET:-dev-csrf-secret-minimum-32-characters}
    ports:
      - "3000:3000"
    volumes:
      - ./apps/api/src:/app/src
      - ./storage:/app/storage
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy

  web:
    build:
      context: .
      dockerfile: Containerfile.web
    environment:
      VITE_API_URL: ${VITE_API_URL:-http://localhost:3000}
    ports:
      - "5173:5173"
    volumes:
      - ./apps/web/src:/app/src
    depends_on:
      - api

  redis:
    image: redis:7-alpine
    ports:
      - "6379:6379"
    volumes:
      - redis-data:/data
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5

  pgadmin:
    image: dpage/pgadmin4
    environment:
      PGADMIN_DEFAULT_EMAIL: admin@qms.local
      PGADMIN_DEFAULT_PASSWORD: admin
    ports:
      - "8080:80"
    depends_on:
      - postgres
    profiles:
      - tools  # Only start with: podman compose --profile tools up

volumes:
  pgdata:
  redis-data:
```

### 4.3 Production Podman Compose

```yaml
# compose.prod.yml

version: '3.8'

services:
  postgres-primary:
    image: postgres:18-alpine
    environment:
      POSTGRES_DB: qms
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
    volumes:
      - pgdata-primary:/var/lib/postgresql/data
      - ./database/migrations:/docker-entrypoint-initdb.d
    networks:
      - qms-net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${DB_USER}"]
      interval: 10s
      timeout: 5s
      retries: 5
    deploy:
      resources:
        limits:
          memory: 2G
        reservations:
          memory: 1G

  postgres-replica:
    image: postgres:18-alpine
    environment:
      POSTGRES_DB: qms
      POSTGRES_USER: ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASSWORD}
      PGUSER: ${DB_USER}
    volumes:
      - pgdata-replica:/var/lib/postgresql/data
    networks:
      - qms-net
    depends_on:
      postgres-primary:
        condition: service_healthy
    command: >
      postgres
      -c hot_standby=on
      -c primary_conninfo="host=postgres-primary port=5432 user=${DB_USER} password=${DB_PASSWORD}"
    deploy:
      resources:
        limits:
          memory: 2G

  api:
    build:
      context: .
      dockerfile: Containerfile.api.prod
    environment:
      NODE_ENV: production
      DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@postgres-primary:5432/qms
      READ_DATABASE_URL: postgresql://${DB_USER}:${DB_PASSWORD}@postgres-replica:5432/qms
      JWT_SECRET: ${JWT_SECRET}
      JWT_EXPIRY: ${JWT_EXPIRY:-24h}
      FRONTEND_URL: ${FRONTEND_URL}
      STORAGE_PATH: /app/storage
      LOG_LEVEL: ${LOG_LEVEL:-info}
      AUDIT_SECRET_KEY: ${AUDIT_SECRET_KEY}
      REDIS_URL: redis://redis:6379
      CSRF_SECRET: ${CSRF_SECRET}
    volumes:
      - storage-data:/app/storage
    networks:
      - qms-net
    depends_on:
      postgres-primary:
        condition: service_healthy
      redis:
        condition: service_healthy
    deploy:
      replicas: 2
      resources:
        limits:
          memory: 1G
        reservations:
          memory: 512M
    restart_policy:
      condition: on-failure
      delay: 5s
      max_attempts: 3

  web:
    build:
      context: .
      dockerfile: Containerfile.web.prod
    environment:
      VITE_API_URL: ${API_URL}
    networks:
      - qms-net
    depends_on:
      - api
    deploy:
      resources:
        limits:
          memory: 256M

  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./docker/nginx/nginx.conf:/etc/nginx/nginx.conf:Z
      - ./docker/nginx/ssl:/etc/nginx/ssl:Z
      - ./apps/web/dist:/usr/share/nginx/html:Z
    networks:
      - qms-net
    depends_on:
      - web
      - api
    deploy:
      resources:
        limits:
          memory: 256M

  redis:
    image: redis:7-alpine
    volumes:
      - redis-data:/data
    networks:
      - qms-net
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 10s
      timeout: 5s
      retries: 5
    deploy:
      resources:
        limits:
          memory: 512M

volumes:
  pgdata-primary:
  pgdata-replica:
  storage-data:
  redis-data:

networks:
  qms-net:
    driver: bridge
```

### 4.4 CI/CD with Podman

```yaml
# .github/workflows/ci-cd.yml

name: CI/CD Pipeline

on:
  push:
    branches: [main, develop]
  pull_request:
    branches: [main]

jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
      - run: pnpm install
      - run: pnpm lint

  test:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:18-alpine
        env:
          POSTGRES_DB: qms_test
          POSTGRES_USER: test_user
          POSTGRES_PASSWORD: test_password
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      redis:
        image: redis:7-alpine
        ports:
          - 6379:6379
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v3
      - run: pnpm install
      - run: pnpm test
        env:
          DATABASE_URL: postgresql://test_user:test_password@localhost:5432/qms_test
          REDIS_URL: redis://localhost:6379

  build:
    needs: [lint, test]
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      # Install Podman (already available on ubuntu-latest runners)
      - name: Verify Podman
        run: podman --version

      - name: Build API image
        run: podman build -f Containerfile.api.prod -t qms-api:${{ github.sha }} .

      - name: Build Web image
        run: podman build -f Containerfile.web.prod -t qms-web:${{ github.sha }} .

      - name: Push to registry
        if: github.ref == 'refs/heads/main' || github.ref == 'refs/heads/develop'
        run: |
          podman push qms-api:${{ github.sha }} ${{ secrets.REGISTRY }}/qms-api:${{ github.sha }}
          podman push qms-web:${{ github.sha }} ${{ secrets.REGISTRY }}/qms-web:${{ github.sha }}

  deploy-staging:
    needs: build
    if: github.ref == 'refs/heads/develop'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to staging
        run: |
          # Podman play with Kubernetes YAML or podman-compose
          podman compose -f compose.prod.yml up -d

  deploy-production:
    needs: build
    if: github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Deploy to production
        run: |
          echo "Deploying to production..."
          # Use podman play kube, podman compose, or Ansible + Podman
```

### 4.5 Podman-Specific Security Benefits

Podman provides security advantages over Docker that this QMS platform benefits from:

| Feature | Benefit for QMS |
|---|---|
| **Rootless by default** | No root daemon — container breakout doesn't give root on host |
| **No daemon** | No single point of failure / attack surface |
| **User namespace mapping** | Container UID 0 maps to unprivileged host UID |
| **SELinux integration** | Mandatory access control on container processes (RHEL/CentOS) |
| `--security-opt no-new-privileges` | Prevents privilege escalation inside containers |
| `--read-only` | Container filesystem is immutable; only mounted volumes are writable |

**Production hardening:**
```bash
# Run API container with maximum security
podman run \
  --read-only \
  --tmpfs /tmp \
  --security-opt no-new-privileges \
  --cap-drop ALL \
  --cap-add NET_BIND_SERVICE \
  --pids-limit 100 \
  --memory 1g \
  --cpus 1 \
  -e NODE_ENV=production \
  qms-api:latest
```

---

## 5. Package Summary

All packages are free for commercial use:

| Package | License | Purpose | Replaces |
|---|---|---|---|
| **Kysely** | MIT | Type-safe SQL query builder | Raw SQL string interpolation |
| **BullMQ** | MIT | Redis-backed job/event queue | In-process EventEmitter |
| **ioredis** | MIT | Redis client | (new — Redis was optional) |
| **dbmate** | MIT | SQL-first migration tool | node-pg-migrate |
| **csrf-csrf** | MIT | CSRF protection for cookie auth | (new — no CSRF before) |
| **pg-query-stream** | MIT | Streaming query results for exports | Unbounded SELECT |
| **Podman** | Apache-2.0 | Container runtime | Docker |
| **Buildah** | Apache-2.0 | OCI image builder | docker build |
| **Skopeo** | Apache-2.0 | Registry image operations | docker push/pull |

---

## 6. Updated Remediation Timeline

| Sprint | Issues | Estimated Hours | Milestone |
|---|---|---|---|
| Sprint 1 (Week 1–2) | 1.1, 1.3, 1.4, 2.5, 2.6, 2.8, 2.11, 3.2–3.6 | ~40h | Schema & security fixes |
| Sprint 2 (Week 3–4) | 1.2, 1.5, 2.1, 2.2, 2.3, 2.4, 2.7, 2.9, 2.10 | ~55h | Architecture fixes |
| Sprint 3 (Week 5) | 3.1, 3.7–3.10, Podman migration | ~30h | Infrastructure & tooling |

**Total: ~125 hours across 5 weeks** — run in parallel with Phase 1 Foundation development.

After Sprint 3, the codebase is ready for full-speed MVP development with all P0 and P1 issues resolved.
