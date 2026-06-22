// Workflow Engine Domain Types
import { z } from 'zod';

export const WorkflowInstanceStatus = z.enum(['running', 'completed', 'cancelled', 'error']);

export const workflowDefinitionSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string().min(1).max(255),
  description: z.string().optional(),
  entityType: z.string().min(1).max(100),
  isActive: z.boolean().default(true),
  isSystem: z.boolean().default(false),
  definition: z.record(z.string(), z.unknown()), // JSONB: states, transitions, guards, actions
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string().uuid().optional(),
  updatedBy: z.string().uuid().optional(),
});

export const workflowInstanceSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  definitionId: z.string().uuid(),
  entityType: z.string().min(1).max(100),
  entityId: z.string().uuid(),
  currentState: z.string().min(1).max(100),
  status: WorkflowInstanceStatus,
  contextData: z.record(z.string(), z.unknown()).default({}),
  startedAt: z.date(),
  completedAt: z.date().optional(),
  completedBy: z.string().uuid().optional(),
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type WorkflowDefinition = z.infer<typeof workflowDefinitionSchema>;
export type WorkflowInstance = z.infer<typeof workflowInstanceSchema>;
