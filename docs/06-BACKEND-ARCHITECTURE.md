# 06 — Backend Architecture

## 6.1 Overview

The backend is built with **HonoJS** and **TypeScript**, following a **modular monolith** architecture. Each bounded context is isolated in its own module with clear interfaces for cross-context communication.

> ⚠️ **Required version pin**: `hono` must be pinned to `^4.12.0` or later. Releases up to and including the current `4.12.26` fix a CORS credential-reflection vulnerability and a JWT time-claim validation bypass (`exp`/`nbf`/`iat` could be silently skipped if non-numeric). Both are directly relevant to the auth middleware and CORS config below. See [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) §17.5 for full detail. Add a unit test asserting a token with a non-numeric `exp` claim is rejected by `authMiddleware`.

## 6.2 Architecture Layers

```
┌─────────────────────────────────────────────────────────────────────┐
│                         PRESENTATION LAYER                          │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌──────────┐  │
│  │  Auth   │  │   API   │  │  Admin  │  │  Health │  │  Socket  │  │
│  │ Routes  │  │ Routes  │  │ Routes  │  │  Check  │  │  Events  │  │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘  └────┬─────┘  │
│       └────────────┴────────────┴────────────┴────────────┘        │
│                              Router                                │
└─────────────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────────────┐
│                        APPLICATION LAYER                            │
│  ┌─────────────────────────────────────────────────────────────┐    │
│  │                    MIDDLEWARE STACK                         │    │
│  │  Auth → Tenant → RBAC → Validation → Audit → Error Handler │    │
│  └─────────────────────────────────────────────────────────────┘    │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐               │
│  │  Auth   │  │Document │  │ Project │  │ Quality │  ...            │
│  │ Service │  │ Service │  │ Service │  │ Service │               │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘               │
│       └────────────┴────────────┴────────────┘                     │
│                          Services                                 │
└─────────────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────────────┐
│                        DOMAIN LAYER                                 │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐               │
│  │  Auth   │  │Document │  │ Project │  │ Quality │  ...            │
│  │  Repo   │  │  Repo   │  │  Repo   │  │  Repo   │               │
│  └────┬────┘  └────┬────┘  └────┬────┘  └────┬────┘               │
│       └────────────┴────────────┴────────────┘                     │
│                        Repositories                               │
└─────────────────────────────────────────────────────────────────────┘
┌─────────────────────────────────────────────────────────────────────┐
│                      INFRASTRUCTURE LAYER                           │
│  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌─────────┐  ┌──────────┐  │
│  │  DB     │  │ Storage │  │  Cache  │  │  Email  │  │  Socket  │  │
│  │(Postgres│  │ (Local) │  │ (Redis) │  │  (SMTP) │  │   (IO)   │  │
│  │  + RLS) │  │         │  │         │  │         │  │          │  │
│  └─────────┘  └─────────┘  └─────────┘  └─────────┘  └──────────┘  │
└─────────────────────────────────────────────────────────────────────┘
```

## 6.3 Middleware Pipeline

```typescript
// apps/api/src/app.ts
import { Hono } from 'hono';
import { authMiddleware } from './shared/middleware/auth.middleware';
import { tenantMiddleware } from './shared/middleware/tenant.middleware';
import { rbacMiddleware } from './shared/middleware/rbac.middleware';
import { validationMiddleware } from './shared/middleware/validation.middleware';
import { auditMiddleware } from './shared/middleware/audit.middleware';
import { errorMiddleware } from './shared/middleware/error.middleware';

const app = new Hono();

// Global middleware (applied to all routes)
app.use('*', errorMiddleware);
app.use('*', authMiddleware);        // Validates JWT, attaches user to context
app.use('*', tenantMiddleware);     // Validates tenant, sets RLS context
app.use('*', auditMiddleware);      // Logs all requests to audit trail

// Route groups
const api = app.basePath('/api/v1');

// Auth routes (no tenant check needed for login)
api.route('/auth', authRoutes);

// All other routes require RBAC
api.use('/documents/*', rbacMiddleware({ resource: 'documents' }));
api.use('/projects/*', rbacMiddleware({ resource: 'projects' }));
api.use('/tasks/*', rbacMiddleware({ resource: 'tasks' }));
api.use('/capas/*', rbacMiddleware({ resource: 'capas' }));
api.use('/audits/*', rbacMiddleware({ resource: 'audits' }));
api.use('/training/*', rbacMiddleware({ resource: 'training' }));
api.use('/kb/*', rbacMiddleware({ resource: 'knowledge' }));

// Feature routes
api.route('/documents', documentRoutes);
api.route('/projects', projectRoutes);
api.route('/tasks', taskRoutes);
api.route('/capas', capaRoutes);
api.route('/audits', auditRoutes);
api.route('/training', trainingRoutes);
api.route('/kb', knowledgeRoutes);
api.route('/workflows', workflowRoutes);
api.route('/notifications', notificationRoutes);
api.route('/audit-log', auditLogRoutes);
api.route('/admin', adminRoutes);
```

## 6.4 Module Architecture Pattern

Each module follows a consistent structure:

```
modules/{module-name}/
├── {module-name}.routes.ts      # Hono route definitions
├── {module-name}.service.ts     # Business logic
├── {module-name}.repository.ts  # Data access
├── {module-name}.types.ts       # TypeScript types/interfaces
├── {module-name}.validator.ts   # Zod validators
└── index.ts                     # Public exports
```

### Example: Document Module

```typescript
// modules/documents/documents.service.ts
import { db } from '../../infrastructure/database/db';
import { DocumentRepository } from './documents.repository';
import { WorkflowEngine } from '../workflows/workflows.service';
import { AuditService } from '../audit/audit.service';
import { NotificationService } from '../notifications/notifications.service';
import { AppError } from '../../shared/utils/app-error';

export class DocumentService {
  constructor(
    private repo: DocumentRepository,
    private workflowEngine: WorkflowEngine,
    private audit: AuditService,
    private notifier: NotificationService
  ) {}

  async create(ctx: Context, input: CreateDocumentInput) {
    return db.transaction(async (tx) => {
      // 1. Generate document number
      const docNumber = await this.generateDocumentNumber(input.categoryId, tx);

      // 2. Create document record
      const doc = await this.repo.create(tx, {
        ...input,
        documentNumber: docNumber,
        status: 'draft',
        currentVersion: 0,
        createdBy: ctx.get('user').id,
        tenantId: ctx.get('tenant').id
      });

      // 3. Create initial version
      const version = await this.repo.createVersion(tx, {
        documentId: doc.id,
        versionNumber: 0,
        versionLabel: 'DRAFT',
        content: input.content,
        contentFormat: input.content.format,
        createdBy: ctx.get('user').id
      });

      // 4. Log audit event
      await this.audit.log(tx, {
        entityType: 'document',
        entityId: doc.id,
        action: 'create',
        userId: ctx.get('user').id,
        current_state: doc,
        description: `Document ${docNumber} created`
      });

      // 5. Send notification
      await this.notifier.send({
        userId: doc.reviewerId,
        type: 'document_assigned_for_review',
        title: 'New Document for Review',
        message: `Document ${docNumber} "${doc.title}" has been assigned for your review.`,
        entityType: 'document',
        entityId: doc.id
      });

      return doc;
    });
  }

  async submitForReview(ctx: Context, documentId: string) {
    return db.transaction(async (tx) => {
      const doc = await this.repo.findById(tx, documentId);
      if (!doc) throw new AppError('Document not found', 404);
      if (doc.status !== 'draft' && doc.status !== 'rejected') {
        throw new AppError('Document cannot be submitted from current state', 400);
      }

      // Start workflow
      const workflowInstance = await this.workflowEngine.startInstance(tx, {
        definitionId: 'document-approval-workflow',
        entityType: 'document',
        entityId: doc.id,
        contextData: { documentId: doc.id, submitterId: ctx.get('user').id }
      });

      // Update document
      const updated = await this.repo.update(tx, documentId, {
        status: 'in_review',
        workflowInstanceId: workflowInstance.id,
        updatedBy: ctx.get('user').id
      });

      await this.audit.log(tx, {
        entityType: 'document',
        entityId: documentId,
        action: 'transition',
        userId: ctx.get('user').id,
        previous_state: { status: doc.status },
        current_state: { status: 'in_review' },
        changed_fields: ['status', 'workflow_instance_id'],
        description: `Document submitted for review`
      });

      return updated;
    });
  }

  // ... more methods
}
```

## 6.5 Repository Pattern

```typescript
// infrastructure/database/repositories/base-repository.ts
import { Pool, PoolClient } from 'pg';
import { v4 as uuidv4 } from 'uuid';

export abstract class BaseRepository<T> {
  protected pool: Pool;
  protected tableName: string;

  constructor(pool: Pool, tableName: string) {
    this.pool = pool;
    this.tableName = tableName;
  }

  async findById(client: Pool | PoolClient, id: string): Promise<T | null> {
    const query = `SELECT * FROM ${this.tableName} WHERE id = $1`;
    const result = await client.query(query, [id]);
    return result.rows[0] || null;
  }

  async findAll(client: Pool | PoolClient, filters?: Record<string, any>, page = 1, pageSize = 20): Promise<{ data: T[]; total: number }> {
    // Implementation with dynamic filtering and pagination
    const offset = (page - 1) * pageSize;
    const query = `
      SELECT * FROM ${this.tableName}
      WHERE tenant_id = current_setting('app.current_tenant_id')::UUID
      ORDER BY created_at DESC
      LIMIT $1 OFFSET $2
    `;
    const result = await client.query(query, [pageSize, offset]);
    
    const countQuery = `
      SELECT COUNT(*) FROM ${this.tableName}
      WHERE tenant_id = current_setting('app.current_tenant_id')::UUID
    `;
    const countResult = await client.query(countQuery);
    
    return {
      data: result.rows,
      total: parseInt(countResult.rows[0].count)
    };
  }

  async create(client: Pool | PoolClient, data: Partial<T>): Promise<T> {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const placeholders = values.map((_, i) => `$${i + 1}`).join(', ');
    
    const query = `
      INSERT INTO ${this.tableName} (${keys.join(', ')})
      VALUES (${placeholders})
      RETURNING *
    `;
    
    const result = await client.query(query, values);
    return result.rows[0];
  }

  async update(client: Pool | PoolClient, id: string, data: Partial<T>): Promise<T | null> {
    const keys = Object.keys(data);
    const values = Object.values(data);
    const setClause = keys.map((key, i) => `${key} = $${i + 1}`).join(', ');
    
    const query = `
      UPDATE ${this.tableName}
      SET ${setClause}, updated_at = NOW()
      WHERE id = $${keys.length + 1}
      RETURNING *
    `;
    
    const result = await client.query(query, [...values, id]);
    return result.rows[0] || null;
  }

  async delete(client: Pool | PoolClient, id: string): Promise<boolean> {
    const query = `DELETE FROM ${this.tableName} WHERE id = $1`;
    const result = await client.query(query, [id]);
    return result.rowCount > 0;
  }
}
```

## 6.6 Configuration Management

```typescript
// config/index.ts
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  DATABASE_URL: z.string(),
  DATABASE_POOL_SIZE: z.coerce.number().default(10),
  JWT_SECRET: z.string(),
  JWT_EXPIRY: z.string().default('24h'),
  REDIS_URL: z.string().optional(),
  STORAGE_PATH: z.string().default('./storage'),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
});

export const config = envSchema.parse(process.env);
```

## 6.7 Error Handling

```typescript
// shared/utils/app-error.ts
export class AppError extends Error {
  constructor(
    public message: string,
    public statusCode: number = 500,
    public code?: string,
    public details?: Record<string, any>
  ) {
    super(message);
    this.name = 'AppError';
  }
}

// shared/middleware/error.middleware.ts
export const errorMiddleware = async (err: Error, ctx: Context, next: Next) => {
  if (err instanceof AppError) {
    return ctx.json({
      success: false,
      error: {
        code: err.code || 'INTERNAL_001',
        message: err.message,
        details: err.details
      }
    }, err.statusCode);
  }

  // Log unexpected errors
  console.error('Unhandled error:', err);

  return ctx.json({
    success: false,
    error: {
      code: 'INTERNAL_001',
      message: 'Internal server error'
    }
  }, 500);
};
```

## 6.8 Validation

```typescript
// modules/documents/documents.validator.ts
import { z } from 'zod';
import { zValidator } from '@hono/zod-validator';

export const createDocumentSchema = z.object({
  categoryId: z.string().uuid(),
  title: z.string().min(3).max(500),
  description: z.string().max(2000).optional(),
  tags: z.array(z.string()).max(10).optional().default([]),
  content: z.object({
    format: z.enum(['markdown', 'html', 'pdf', 'docx']),
    body: z.string().min(1)
  }),
  reviewerId: z.string().uuid().optional(),
  approverId: z.string().uuid().optional(),
  reviewDueDate: z.string().date().optional(),
  nextReviewDate: z.string().date().optional(),
});

export const updateDocumentSchema = createDocumentSchema.partial();

// Usage in routes
app.post('/', zValidator('json', createDocumentSchema), async (ctx) => {
  const input = ctx.req.valid('json');
  const doc = await documentService.create(ctx, input);
  return ctx.json({ success: true, data: doc });
});
```

## 6.9 Socket.IO Integration

> ⚠️ **Required version pin**: `socket.io` must be pinned to the patched 4.8.x line (latest 4.8.3 as of this audit) — a recent release fixes **CVE-2026-33151**. See [17-DEPENDENCY-AUDIT.md](./17-DEPENDENCY-AUDIT.md) §17.6. Also note the `cors.origin` config below must remain an explicit `FRONTEND_URL` value, never a wildcard combined with `credentials: true` — a related Hono CORS CVE (§17.5) makes this pattern's correctness load-bearing, not just a style preference.

```typescript
// infrastructure/socket/socket.ts
import { Server } from 'socket.io';
import { createServer } from 'http';
import { app } from '../../apps/api/src/app';

const server = createServer(app);
const io = new Server(server, {
  cors: {
    origin: process.env.FRONTEND_URL,
    methods: ['GET', 'POST'],
    credentials: true
  }
});

// Authentication middleware for Socket.IO
io.use((socket, next) => {
  const token = socket.handshake.auth.token;
  if (!token) return next(new Error('Authentication required'));
  
  try {
    const user = verifyToken(token);
    socket.data.user = user;
    next();
  } catch (err) {
    next(new Error('Invalid token'));
  }
});

io.on('connection', (socket) => {
  const { user } = socket.data;
  
  // Join tenant room
  socket.join(`tenant:${user.tenantId}`);
  
  // Handle join entity room
  socket.on('join-room', ({ room }) => {
    socket.join(room);
  });
  
  // Handle document updates
  socket.on('document:update', ({ documentId, content }) => {
    socket.to(`entity:document:${documentId}`).emit('document:updated', {
      documentId,
      content,
      updatedBy: user.id
    });
  });
  
  // Handle typing indicators
  socket.on('typing', ({ entityId, entityType }) => {
    socket.to(`entity:${entityType}:${entityId}`).emit('typing:indicator', {
      entityId,
      entityType,
      userId: user.id
    });
  });
  
  socket.on('disconnect', () => {
    // Cleanup
  });
});

// Export io for use in services
export { io };

// Start server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
```

## 6.10 Service Dependency Injection

```typescript
// infrastructure/di/container.ts
import { Container } from 'tsyringe';
import { DocumentService } from '../../modules/documents/documents.service';
import { DocumentRepository } from '../../modules/documents/documents.repository';
import { WorkflowEngine } from '../../modules/workflows/workflows.service';
import { AuditService } from '../../modules/audit/audit.service';
import { NotificationService } from '../../modules/notifications/notifications.service';
import { db } from '../database/db';
import { storageService } from '../storage/storage.service';

// Register services
Container.registerInstance('db', db);
Container.registerInstance('storage', storageService);

Container.register(DocumentRepository, { useClass: DocumentRepository });
Container.register(WorkflowEngine, { useClass: WorkflowEngine });
Container.register(AuditService, { useClass: AuditService });
Container.register(NotificationService, { useClass: NotificationService });
Container.register(DocumentService, { useClass: DocumentService });

export { Container };
```
