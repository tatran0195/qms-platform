// Project & Task Management Domain Types
import { z } from 'zod';

// ─── Projects ────────────────────────────────────────────────────────

export const ProjectStatus = z.enum(['planning', 'active', 'on_hold', 'completed', 'cancelled', 'closed']);
export const ProjectCategory = z.enum(['cae_engineering', 'software_development', 'mixed']);

export const projectSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  projectTypeId: z.string().uuid().optional(),
  projectNumber: z.string().min(1).max(100),
  name: z.string().min(1).max(500),
  description: z.string().optional(),
  customerName: z.string().max(255).optional(),
  customerProjectRef: z.string().max(100).optional(),
  status: ProjectStatus,
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  projectManagerId: z.string().uuid().optional(),
  startDate: z.date().optional(),
  endDate: z.date().optional(),
  actualStartDate: z.date().optional(),
  actualEndDate: z.date().optional(),
  budget: z.number().optional(),
  currency: z.string().max(3).default('USD'),
  isHqProject: z.boolean().default(false),
  tags: z.array(z.string()).default([]),
  metadata: z.record(z.string(), z.unknown()).default({}),
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string().uuid().optional(),
  updatedBy: z.string().uuid().optional(),
});

// ─── Tasks ───────────────────────────────────────────────────────────

export const TaskStatus = z.enum(['todo', 'in_progress', 'in_review', 'blocked', 'done', 'cancelled']);
export const TaskType = z.enum([
  'cae_analysis',
  'design',
  'review',
  'testing',
  'documentation',
  'meeting',
  'other',
]);

export const taskSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  projectId: z.string().uuid().optional(),
  milestoneId: z.string().uuid().optional(),
  parentTaskId: z.string().uuid().optional(),
  taskNumber: z.string().min(1).max(100),
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  status: TaskStatus,
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  taskType: TaskType.optional(),
  assigneeId: z.string().uuid().optional(),
  reporterId: z.string().uuid().optional(),
  estimatedHours: z.number().optional(),
  actualHours: z.number().optional(),
  startDate: z.date().optional(),
  dueDate: z.date().optional(),
  completedDate: z.date().optional(),
  tags: z.array(z.string()).default([]),
  metadata: z.record(z.string(), z.unknown()).default({}),
  workflowInstanceId: z.string().uuid().optional(),
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string().uuid().optional(),
  updatedBy: z.string().uuid().optional(),
});

// ─── Types ───────────────────────────────────────────────────────────

export type Project = z.infer<typeof projectSchema>;
export type Task = z.infer<typeof taskSchema>;
