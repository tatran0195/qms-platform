// Document Management Domain Types
import { z } from 'zod';

export const DocumentStatus = z.enum([
  'draft',
  'in_review',
  'pending_approval',
  'approved',
  'rejected',
  'published',
  'archived',
  'obsolete',
  'under_revision',
]);

export const ContentFormat = z.enum(['markdown', 'html', 'pdf', 'docx']);

export const documentSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  categoryId: z.string().uuid().optional(),
  documentNumber: z.string().min(1).max(100),
  title: z.string().min(1).max(500),
  description: z.string().optional(),
  status: DocumentStatus,
  currentVersionId: z.string().uuid().optional(),
  currentVersion: z.number().int().nonnegative().default(0),
  ownerId: z.string().uuid().optional(),
  reviewerId: z.string().uuid().optional(),
  approverId: z.string().uuid().optional(),
  effectiveDate: z.date().optional(),
  reviewDueDate: z.date().optional(),
  nextReviewDate: z.date().optional(),
  retentionUntil: z.date().optional(),
  tags: z.array(z.string()).default([]),
  workflowInstanceId: z.string().uuid().optional(),
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
  createdBy: z.string().uuid().optional(),
  updatedBy: z.string().uuid().optional(),
});

export const documentVersionSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string().uuid(),
  versionNumber: z.number().int().nonnegative(),
  versionLabel: z.string().max(20).optional(),
  content: z.record(z.string(), z.unknown()).optional(),
  contentFormat: ContentFormat.default('markdown'),
  filePath: z.string().max(500).optional(),
  fileSize: z.number().optional(),
  fileMimeType: z.string().max(100).optional(),
  changeDescription: z.string().optional(),
  changeReason: z.string().max(200).optional(),
  createdBy: z.string().uuid(),
  createdAt: z.date(),
});

export const documentApprovalSchema = z.object({
  id: z.string().uuid(),
  documentId: z.string().uuid(),
  documentVersionId: z.string().uuid().optional(),
  reviewerId: z.string().uuid().optional(),
  approverId: z.string().uuid().optional(),
  reviewStatus: z.enum(['pending', 'approved', 'rejected', 'commented']).optional(),
  approvalStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
  reviewComments: z.string().optional(),
  approvalComments: z.string().optional(),
  reviewedAt: z.date().optional(),
  approvedAt: z.date().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const documentCategorySchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid(),
  parentId: z.string().uuid().optional(),
  name: z.string().min(1).max(255),
  codePrefix: z.string().min(1).max(20),
  description: z.string().optional(),
  sortOrder: z.number().int().default(0),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// ─── API Request Schemas ─────────────────────────────────────────────

export const createDocumentSchema = z.object({
  categoryId: z.string().uuid(),
  title: z.string().min(3).max(500),
  description: z.string().max(2000).optional(),
  tags: z.array(z.string()).max(10).default([]),
  content: z.object({
    format: ContentFormat,
    body: z.string().min(1),
  }),
  reviewerId: z.string().uuid().optional(),
  approverId: z.string().uuid().optional(),
  reviewDueDate: z.string().optional(),
  nextReviewDate: z.string().optional(),
});

export const updateDocumentSchema = createDocumentSchema.partial();

// ─── Types ───────────────────────────────────────────────────────────

export type Document = z.infer<typeof documentSchema>;
export type DocumentVersion = z.infer<typeof documentVersionSchema>;
export type DocumentApproval = z.infer<typeof documentApprovalSchema>;
export type DocumentCategory = z.infer<typeof documentCategorySchema>;
export type CreateDocumentInput = z.infer<typeof createDocumentSchema>;
export type UpdateDocumentInput = z.infer<typeof updateDocumentSchema>;
