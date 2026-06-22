// Domain Events
import { z } from 'zod';

export const domainEventSchema = z.object({
  id: z.string().uuid(),
  type: z.string(),
  aggregateType: z.string(),
  aggregateId: z.string().uuid(),
  tenantId: z.string().uuid(),
  userId: z.string().uuid().optional(),
  timestamp: z.string(),
  payload: z.record(z.string(), z.unknown()),
  metadata: z.object({
    source: z.string(),
    version: z.string(),
    correlationId: z.string().uuid(),
    causationId: z.string().uuid().optional(),
  }),
});

export type DomainEvent = z.infer<typeof domainEventSchema>;

// ─── Event Type Constants ────────────────────────────────────────────

export const EventTypes = {
  // Document
  DOCUMENT_CREATED: 'document:created',
  DOCUMENT_SUBMITTED_FOR_REVIEW: 'document:submitted_for_review',
  DOCUMENT_REVIEWED: 'document:reviewed',
  DOCUMENT_APPROVED: 'document:approved',
  DOCUMENT_PUBLISHED: 'document:published',
  DOCUMENT_VERSION_CREATED: 'document:version_created',
  DOCUMENT_ARCHIVED: 'document:archived',

  // Project
  PROJECT_CREATED: 'project:created',
  PROJECT_STATUS_CHANGED: 'project:status_changed',
  PROJECT_MEMBER_ADDED: 'project:member_added',

  // Task
  TASK_CREATED: 'task:created',
  TASK_ASSIGNED: 'task:assigned',
  TASK_STATUS_CHANGED: 'task:status_changed',
  TASK_COMMENTED: 'task:commented',

  // CAPA
  CAPA_CREATED: 'capa:created',
  CAPA_STATUS_CHANGED: 'capa:status_changed',
  CAPA_ACTION_COMPLETED: 'capa:action_completed',
  CAPA_VERIFIED: 'capa:verified',

  // Workflow
  WORKFLOW_STARTED: 'workflow:started',
  WORKFLOW_TRANSITIONED: 'workflow:transitioned',
  WORKFLOW_COMPLETED: 'workflow:completed',

  // Training
  TRAINING_ASSIGNED: 'training:assigned',
  TRAINING_COMPLETED: 'training:completed',
} as const;

export type EventType = (typeof EventTypes)[keyof typeof EventTypes];
