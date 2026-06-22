// Quality Management Domain Types (CAPA, NCR, Audits)
import { z } from 'zod';

// ─── CAPA ────────────────────────────────────────────────────────────

export const CAPAType = z.enum(['corrective', 'preventive']);
export const CAPAStatus = z.enum([
  'open',
  'investigating',
  'action_planned',
  'in_progress',
  'pending_verification',
  'effectiveness_check',
  'closed',
  'rejected',
]);
export const CAPASeverity = z.enum(['minor', 'major', 'critical']);
export const CAPASource = z.enum([
  'audit',
  'customer_complaint',
  'internal_review',
  'process_deviation',
  'management_review',
  'other',
]);

export const capaSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  capaNumber: z.string().min(1).max(100),
  title: z.string().min(1).max(500),
  description: z.string(),
  capaType: CAPAType,
  source: CAPASource.optional(),
  status: CAPAStatus,
  severity: CAPASeverity.optional(),
  priority: z.enum(['low', 'medium', 'high', 'critical']).optional(),
  projectId: z.string().uuid().optional(),
  ownerId: z.string().uuid().optional(),
  targetDate: z.date().optional(),
  actualCloseDate: z.date().optional(),
  rootCause: z.string().optional(),
  containmentAction: z.string().optional(),
  correctiveAction: z.string().optional(),
  preventiveAction: z.string().optional(),
  effectivenessResult: z.string().optional(),
  tags: z.array(z.string()).default([]),
  workflowInstanceId: z.string().uuid().optional(),
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string().uuid().optional(),
  updatedBy: z.string().uuid().optional(),
});

export const capaActionSchema = z.object({
  id: z.string().uuid(),
  capaId: z.string().uuid(),
  actionType: z.enum(['correction', 'corrective', 'preventive']),
  description: z.string(),
  assignedTo: z.string().uuid().optional(),
  dueDate: z.date().optional(),
  completedDate: z.date().optional(),
  status: z.enum(['planned', 'in_progress', 'completed', 'verified', 'cancelled']).default('planned'),
  effectivenessVerified: z.boolean().default(false),
  verificationDate: z.date().optional(),
  verifiedBy: z.string().uuid().optional(),
  verificationNotes: z.string().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// ─── NCR ─────────────────────────────────────────────────────────────

export const NCRType = z.enum(['product', 'process', 'system', 'supplier']);
export const NCRStatus = z.enum([
  'identified',
  'under_investigation',
  'action_required',
  'action_in_progress',
  'verification_pending',
  'closed',
  'escalated',
]);

export const nonConformanceSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  ncrNumber: z.string().min(1).max(100),
  title: z.string().min(1).max(500),
  description: z.string(),
  ncrType: NCRType,
  status: NCRStatus,
  severity: CAPASeverity.optional(),
  projectId: z.string().uuid().optional(),
  documentId: z.string().uuid().optional(),
  detectedBy: z.string().uuid().optional(),
  ownerId: z.string().uuid().optional(),
  detectionDate: z.date(),
  targetResolution: z.date().optional(),
  actualResolution: z.date().optional(),
  disposition: z.string().optional(),
  tags: z.array(z.string()).default([]),
  workflowInstanceId: z.string().uuid().optional(),
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string().uuid().optional(),
  updatedBy: z.string().uuid().optional(),
});

// ─── Types ───────────────────────────────────────────────────────────

export type CAPA = z.infer<typeof capaSchema>;
export type CAPAAction = z.infer<typeof capaActionSchema>;
export type NonConformance = z.infer<typeof nonConformanceSchema>;
