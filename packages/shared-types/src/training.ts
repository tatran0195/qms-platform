// Training & Competency Domain Types
import { z } from 'zod';

export const TrainingProgramStatus = z.enum(['draft', 'active', 'archived']);
export const TrainingRecordStatus = z.enum(['not_started', 'in_progress', 'completed', 'expired', 'failed']);
export const UserCompetencyStatus = z.enum(['active', 'expired', 'pending_validation', 'validated']);

export const trainingProgramSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  name: z.string().min(1).max(255),
  code: z.string().min(1).max(50),
  description: z.string().optional(),
  category: z.string().optional(),
  targetRoles: z.array(z.string()).optional(),
  competencyIds: z.array(z.string().uuid()).default([]),
  durationHours: z.number().optional(),
  isMandatory: z.boolean().default(false),
  recurrenceMonths: z.number().int().optional(),
  status: TrainingProgramStatus,
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string().uuid().optional(),
  updatedBy: z.string().uuid().optional(),
});

export const trainingRecordSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  userId: z.string().uuid(),
  programId: z.string().uuid().optional(),
  moduleId: z.string().uuid().optional(),
  status: TrainingRecordStatus,
  startedAt: z.date().optional(),
  completedAt: z.date().optional(),
  expiresAt: z.date().optional(),
  score: z.number().int().optional(),
  passed: z.boolean().optional(),
  certificatePath: z.string().optional(),
  trainerId: z.string().uuid().optional(),
  notes: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const userCompetencySchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  userId: z.string().uuid(),
  competencyId: z.string().uuid(),
  currentLevel: z.number().int().optional(),
  validatedBy: z.string().uuid().optional(),
  validatedAt: z.date().optional(),
  expiresAt: z.date().optional(),
  status: UserCompetencyStatus,
  evidencePath: z.string().optional(),
  notes: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type TrainingProgram = z.infer<typeof trainingProgramSchema>;
export type TrainingRecord = z.infer<typeof trainingRecordSchema>;
export type UserCompetency = z.infer<typeof userCompetencySchema>;
