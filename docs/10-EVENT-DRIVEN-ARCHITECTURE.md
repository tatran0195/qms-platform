# 10 — Event-Driven Architecture

## 10.1 Overview

The QMS Platform uses an event-driven architecture to decouple bounded contexts and enable real-time collaboration. Events flow through an **in-memory event bus** (with PostgreSQL-backed event store) and are distributed via **Socket.IO** to connected clients.

```
┌─────────────────────────────────────────────────────────────────┐
│                        EVENT BUS                                │
│                                                                 │
│  Domain Service ──► Event Publisher ──► In-Memory EventBus      │
│                        │                    │                   │
│                        │                    ▼                   │
│                        │              Event Handlers            │
│                        │              (Subscribers)             │
│                        │                    │                   │
│                        │                    ▼                   │
│                        │         ┌──────────────────────┐       │
│                        ├────────►│  Audit Logger        │       │
│                        │         ├──────────────────────┤       │
│                        ├────────►│  Notification Sender │       │
│                        │         ├──────────────────────┤       │
│                        ├────────►│  Socket.IO Broadcaster│       │
│                        │         ├──────────────────────┤       │
│                        ├────────►│  Workflow Trigger    │       │
│                        │         ├──────────────────────┤       │
│                        └────────►│  External Webhooks   │       │
│                                  └──────────────────────┘       │
└─────────────────────────────────────────────────────────────────┘
```

---

## 10.2 Event Types

### Domain Events

```typescript
// shared/types/events.ts

type EntityEvent<T = unknown> = {
  id: string;           // UUID
  type: string;         // Event type identifier
  aggregateId: string;  // Entity ID
  aggregateType: string; // Entity type
  tenantId: string;     // Tenant scoping
  userId: string;       // User who triggered
  timestamp: string;    // ISO 8601
  payload: T;           // Event data
  metadata: {
    source: string;
    version: string;
    correlationId: string;  // Links related events
    causationId: string;    // Links cause-effect chain
  };
};

// Document Events
type DocumentCreated = EntityEvent<{
  documentNumber: string;
  title: string;
  categoryId: string;
  ownerId: string;
}>;

type DocumentSubmittedForReview = EntityEvent<{
  previousState: string;
  reviewerId: string;
  reviewDueDate: string;
}>;

type DocumentReviewed = EntityEvent<{
  reviewerId: string;
  reviewStatus: 'approved' | 'rejected' | 'commented';
  comments: string;
}>;

type DocumentApproved = EntityEvent<{
  approverId: string;
  approvalComments: string;
}>;

type DocumentPublished = EntityEvent<{
  effectiveDate: string;
  publishedBy: string;
}>;

type DocumentVersionCreated = EntityEvent<{
  versionNumber: number;
  changeDescription: string;
  previousVersionId: string;
}>;

type DocumentArchived = EntityEvent<{
  archivedBy: string;
  reason: string;
}>;

// Project Events
type ProjectCreated = EntityEvent<{
  projectNumber: string;
  name: string;
  type: 'cae_engineering' | 'software_development' | 'mixed';
  managerId: string;
  isHQProject: boolean;
}>;

type ProjectStatusChanged = EntityEvent<{
  previousStatus: string;
  newStatus: string;
}>;

type ProjectMemberAdded = EntityEvent<{
  userId: string;
  role: string;
}>;

// Task Events
type TaskCreated = EntityEvent<{
  title: string;
  assigneeId: string;
  projectId: string;
  priority: string;
}>;

type TaskAssigned = EntityEvent<{
  assignedTo: string;
  assignedBy: string;
}>;

type TaskStatusChanged = EntityEvent<{
  previousStatus: string;
  newStatus: string;
}>;

type TaskCommented = EntityEvent<{
  commentId: string;
  content: string;
  commentType: string;
}>;

// CAPA Events
type CAPACreated = EntityEvent<{
  capaNumber: string;
  title: string;
  type: 'corrective' | 'preventive';
  severity: string;
}>;

type CAPAStatusChanged = EntityEvent<{
  previousStatus: string;
  newStatus: string;
}>;

type CAPAActionCompleted = EntityEvent<{
  actionId: string;
  completedBy: string;
}>;

type CAPAVerified = EntityEvent<{
  verifiedBy: string;
  effectivenessResult: string;
}>;

// Audit Events
type AuditCreated = EntityEvent<{
  auditNumber: string;
  title: string;
  type: string;
  leadAuditorId: string;
}>;

type AuditFindingCreated = EntityEvent<{
  findingType: string;
  severity: string;
  linkedCAPAId: string;
}>;

// Training Events
type TrainingAssigned = EntityEvent<{
  userId: string;
  programId: string;
  dueDate: string;
}>;

type TrainingCompleted = EntityEvent<{
  userId: string;
  programId: string;
  score: number;
  passed: boolean;
}>;

// Workflow Events
type WorkflowStarted = EntityEvent<{
  definitionId: string;
  initialState: string;
}>;

type WorkflowTransitioned = EntityEvent<{
  fromState: string;
  toState: string;
  transitionId: string;
}>;

type WorkflowCompleted = EntityEvent<{
  finalState: string;
  duration: number;
}>;
```

---

## 10.3 Event Bus Implementation

```typescript
// infrastructure/event-bus/event-bus.ts
import { EventEmitter } from 'events';
import { v4 as uuidv4 } from 'uuid';

type EventHandler = (event: DomainEvent) => Promise<void>;

export class EventBus {
  private emitter = new EventEmitter();
  private handlers = new Map<string, EventHandler[]>();
  private eventStore: EventStore;

  constructor(eventStore: EventStore) {
    this.eventStore = eventStore;
  }

  subscribe(eventType: string, handler: EventHandler): void {
    const handlers = this.handlers.get(eventType) || [];
    handlers.push(handler);
    this.handlers.set(eventType, handlers);
    
    this.emitter.on(eventType, handler);
  }

  unsubscribe(eventType: string, handler: EventHandler): void {
    this.emitter.off(eventType, handler);
  }

  async publish(event: DomainEvent): Promise<void> {
    // 1. Store event
    await this.eventStore.store(event);
    
    // 2. Emit to handlers
    this.emitter.emit(event.type, event);
    
    // 3. Broadcast via Socket.IO
    await this.broadcastViaSocket(event);
  }

  private async broadcastViaSocket(event: DomainEvent): Promise<void> {
    const { io } = await import('../socket/socket');
    
    // Broadcast to tenant room
    io.to(`tenant:${event.tenantId}`).emit('event:new', {
      type: event.type,
      aggregateId: event.aggregateId,
      aggregateType: event.aggregateType,
      userId: event.userId,
      timestamp: event.timestamp,
    });
    
    // Broadcast to entity room
    const room = `entity:${event.aggregateType}:${event.aggregateId}`;
    io.to(room).emit('event:entity', {
      ...event,
      room,
    });
  }
}

// Global singleton
export const eventBus = new EventBus(new EventStore());
```

---

## 10.4 Event Store (PostgreSQL-backed)

```sql
CREATE TABLE qms.domain_events (
    id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    event_type      VARCHAR(100) NOT NULL,
    aggregate_type  VARCHAR(100) NOT NULL,
    aggregate_id    UUID NOT NULL,
    tenant_id       UUID NOT NULL,
    user_id         UUID,
    payload         JSONB NOT NULL,
    metadata        JSONB NOT NULL,
    correlation_id  UUID,
    causation_id    UUID,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_domain_events_aggregate ON qms.domain_events(aggregate_type, aggregate_id);
CREATE INDEX idx_domain_events_type ON qms.domain_events(event_type);
CREATE INDEX idx_domain_events_tenant ON qms.domain_events(tenant_id);
CREATE INDEX idx_domain_events_created ON qms.domain_events(created_at DESC);
CREATE INDEX idx_domain_events_correlation ON qms.domain_events(correlation_id);
```

```typescript
// infrastructure/event-bus/event-store.ts
class EventStore {
  async store(event: DomainEvent): Promise<void> {
    await db.query(
      `INSERT INTO qms.domain_events 
       (id, event_type, aggregate_type, aggregate_id, tenant_id, user_id, 
        payload, metadata, correlation_id, causation_id, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
      [
        event.id, event.type, event.aggregateType, event.aggregateId,
        event.tenantId, event.userId,
        JSON.stringify(event.payload), JSON.stringify(event.metadata),
        event.metadata.correlationId, event.metadata.causationId,
        event.timestamp
      ]
    );
  }

  async getEventsForAggregate(
    aggregateType: string,
    aggregateId: string
  ): Promise<DomainEvent[]> {
    const result = await db.query(
      `SELECT * FROM qms.domain_events 
       WHERE aggregate_type = $1 AND aggregate_id = $2 
       ORDER BY created_at ASC`,
      [aggregateType, aggregateId]
    );
    return result.rows;
  }

  async getEventsSince(
    tenantId: string,
    since: Date,
    limit: number = 100
  ): Promise<DomainEvent[]> {
    const result = await db.query(
      `SELECT * FROM qms.domain_events 
       WHERE tenant_id = $1 AND created_at > $2 
       ORDER BY created_at DESC LIMIT $3`,
      [tenantId, since, limit]
    );
    return result.rows;
  }
}
```

---

## 10.5 Event Handlers (Subscribers)

### Audit Logger Handler

```typescript
// modules/audit/handlers/audit-logger.handler.ts
import { eventBus } from '../../infrastructure/event-bus/event-bus';
import { AuditRepository } from '../audit.repository';

export class AuditLoggerHandler {
  constructor(private auditRepo: AuditRepository) {
    this.register();
  }

  private register() {
    // Subscribe to all entity events
    eventBus.subscribe('document:*', this.logAuditEvent.bind(this));
    eventBus.subscribe('project:*', this.logAuditEvent.bind(this));
    eventBus.subscribe('task:*', this.logAuditEvent.bind(this));
    eventBus.subscribe('capa:*', this.logAuditEvent.bind(this));
    eventBus.subscribe('audit:*', this.logAuditEvent.bind(this));
    eventBus.subscribe('training:*', this.logAuditEvent.bind(this));
    eventBus.subscribe('workflow:*', this.logAuditEvent.bind(this));
  }

  private async logAuditEvent(event: DomainEvent) {
    await this.auditRepo.create({
      eventType: event.type,
      aggregateType: event.aggregateType,
      aggregateId: event.aggregateId,
      tenantId: event.tenantId,
      userId: event.userId,
      payload: event.payload,
      correlationId: event.metadata.correlationId,
      timestamp: event.timestamp,
    });
  }
}
```

### Notification Handler

```typescript
// modules/notifications/handlers/notification.handler.ts
import { eventBus } from '../../infrastructure/event-bus/event-bus';
import { NotificationService } from '../notifications.service';

export class NotificationHandler {
  constructor(private notifier: NotificationService) {
    this.register();
  }

  private register() {
    // Document notifications
    eventBus.subscribe('document:submitted_for_review', (event) => {
      this.notifier.send({
        userId: event.payload.reviewerId,
        type: 'document_review_requested',
        title: 'Document Review Requested',
        message: `A new document is ready for your review: ${event.payload.title}`,
        entityType: 'document',
        entityId: event.aggregateId,
      });
    });

    // Task notifications
    eventBus.subscribe('task:assigned', (event) => {
      this.notifier.send({
        userId: event.payload.assignedTo,
        type: 'task_assigned',
        title: 'New Task Assigned',
        message: `You have been assigned to task: ${event.payload.title}`,
        entityType: 'task',
        entityId: event.aggregateId,
      });
    });

    // CAPA notifications
    eventBus.subscribe('capa:action_completed', (event) => {
      this.notifier.send({
        userId: event.aggregateId, // CAPA owner
        type: 'capa_action_completed',
        title: 'CAPA Action Completed',
        message: `An action item on CAPA has been completed`,
        entityType: 'capa',
        entityId: event.aggregateId,
      });
    });

    // Training notifications
    eventBus.subscribe('training:assigned', (event) => {
      this.notifier.send({
        userId: event.payload.userId,
        type: 'training_assigned',
        title: 'New Training Assigned',
        message: `You have been assigned to training: ${event.payload.programId}`,
        entityType: 'training',
        entityId: event.payload.programId,
      });
    });

    // Workflow notifications
    eventBus.subscribe('workflow:transitioned', (event) => {
      this.notifier.send({
        userId: event.userId,
        type: 'workflow_transitioned',
        title: 'Workflow State Changed',
        message: `${event.payload.fromState} → ${event.payload.toState}`,
        entityType: event.aggregateType,
        entityId: event.aggregateId,
      });
    });
  }
}
```

### Workflow Trigger Handler

```typescript
// modules/workflows/handlers/workflow-trigger.handler.ts
import { eventBus } from '../../infrastructure/event-bus/event-bus';
import { WorkflowEngine } from '../workflow-engine';

export class WorkflowTriggerHandler {
  constructor(private engine: WorkflowEngine) {
    this.register();
  }

  private register() {
    eventBus.subscribe('document:created', async (event) => {
      const definition = await this.engine.getDefinitionForEntity('document');
      if (definition) {
        await this.engine.startInstance({
          definitionId: definition.id,
          entityType: 'document',
          entityId: event.aggregateId,
          startedBy: event.userId,
        });
      }
    });

    eventBus.subscribe('capa:created', async (event) => {
      const definition = await this.engine.getDefinitionForEntity('capa');
      if (definition) {
        await this.engine.startInstance({
          definitionId: definition.id,
          entityType: 'capa',
          entityId: event.aggregateId,
          startedBy: event.userId,
        });
      }
    });
  }
}
```

---

## 10.6 Socket.IO Real-time Events

### Client-Side Subscription Model

```typescript
// Client joins rooms
socket.emit('join-tenant', { tenantId: 'uuid' });
socket.emit('join-entity', { entityType: 'document', entityId: 'uuid' });
socket.emit('join-project', { projectId: 'uuid' });

// Client leaves rooms
socket.emit('leave-entity', { entityType: 'document', entityId: 'uuid' });
```

### Server-Side Event Broadcasting

```typescript
// infrastructure/socket/socket-handler.ts
import { Server, Socket } from 'socket.io';

export class SocketHandler {
  private io: Server;

  constructor(io: Server) {
    this.io = io;
    this.setupHandlers();
  }

  private setupHandlers() {
    this.io.on('connection', (socket: Socket) => {
      // Authentication
      const token = socket.handshake.auth.token;
      const user = verifyToken(token);
      socket.data.user = user;

      // Join tenant room
      socket.on('join-tenant', ({ tenantId }) => {
        socket.join(`tenant:${tenantId}`);
      });

      // Join entity room
      socket.on('join-entity', ({ entityType, entityId }) => {
        socket.join(`entity:${entityType}:${entityId}`);
      });

      // Leave entity room
      socket.on('leave-entity', ({ entityType, entityId }) => {
        socket.leave(`entity:${entityType}:${entityId}`);
      });

      // Typing indicators
      socket.on('typing', ({ entityType, entityId }) => {
        socket.to(`entity:${entityType}:${entityId}`).emit('typing:started', {
          userId: user.id,
          entityType,
          entityId,
        });
      });

      socket.on('stop-typing', ({ entityType, entityId }) => {
        socket.to(`entity:${entityType}:${entityId}`).emit('typing:stopped', {
          userId: user.id,
          entityType,
          entityId,
        });
      });

      // Disconnect
      socket.on('disconnect', () => {
        this.io.emit('user:offline', { userId: user.id });
      });
    });
  }

  // Public method to broadcast events
  broadcast(eventType: string, data: any, room?: string) {
    if (room) {
      this.io.to(room).emit(eventType, data);
    } else {
      this.io.emit(eventType, data);
    }
  }
}
```

---

## 10.7 Event Correlation & Causation

```typescript
// Correlation tracking across bounded contexts
type CorrelationContext = {
  correlationId: string;  // Groups related events
  causationId: string;    // Links cause-effect
  userId: string;
  tenantId: string;
};

// Usage in services
async function submitDocumentForReview(ctx: Context, documentId: string) {
  const correlationId = uuidv4();
  
  // 1. Update document status
  const doc = await documentService.update(ctx, documentId, { status: 'in_review' });
  
  // 2. Publish event with correlation
  eventBus.publish({
    id: uuidv4(),
    type: 'document:submitted_for_review',
    aggregateId: documentId,
    aggregateType: 'document',
    tenantId: ctx.get('tenant').id,
    userId: ctx.get('user').id,
    timestamp: new Date().toISOString(),
    payload: { documentId },
    metadata: {
      correlationId,
      causationId: null,
      source: 'document-service',
    },
  });
  
  // 3. Workflow trigger (caused by above event)
  // Will have causationId = event.id
}
```

---

## 10.8 Event Replay & Recovery

```typescript
// infrastructure/event-bus/event-replayer.ts
class EventReplayer {
  async replayEvents(
    aggregateType: string,
    aggregateId: string,
    handler: (event: DomainEvent) => Promise<void>
  ): Promise<void> {
    const events = await this.eventStore.getEventsForAggregate(
      aggregateType,
      aggregateId
    );
    
    for (const event of events) {
      await handler(event);
    }
  }

  async rebuildState(
    aggregateType: string,
    aggregateId: string
  ): Promise<Record<string, any>> {
    const events = await this.eventStore.getEventsForAggregate(
      aggregateType,
      aggregateId
    );
    
    let state = {};
    for (const event of events) {
      state = this.applyEvent(state, event);
    }
    
    return state;
  }

  private applyEvent(state: any, event: DomainEvent): any {
    switch (event.type) {
      case 'document:created':
        return { ...state, ...event.payload, status: 'draft' };
      case 'document:submitted_for_review':
        return { ...state, status: 'in_review' };
      case 'document:approved':
        return { ...state, status: 'approved' };
      case 'document:published':
        return { ...state, status: 'published' };
      // ... more event handlers
      default:
        return state;
    }
  }
}
```

---

## 10.9 Event Sequence Diagram

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant EventBus
    participant DocumentSvc
    participant WorkflowEngine
    participant NotificationSvc
    participant AuditSvc
    participant SocketIO

    User->>Frontend: Click "Submit for Review"
    Frontend->>API: POST /documents/:id/submit
    API->>DocumentSvc: submitForReview(id)
    DocumentSvc->>DocumentSvc: Validate state transition
    DocumentSvc->>DocumentSvc: Update document status
    DocumentSvc->>EventBus: publish(document:submitted_for_review)
    EventBus->>AuditSvc: handle(event)
    AuditSvc->>AuditSvc: Log audit event
    EventBus->>WorkflowEngine: handle(event)
    WorkflowEngine->>WorkflowEngine: Start workflow instance
    EventBus->>NotificationSvc: handle(event)
    NotificationSvc->>NotificationSvc: Create notification
    EventBus->>SocketIO: broadcast(event)
    SocketIO->>Frontend: emit("document:submitted_for_review")
    Frontend->>User: Show success notification
    DocumentSvc->>API: Return updated document
    API->>Frontend: 200 OK
```
