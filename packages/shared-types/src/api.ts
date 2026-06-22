// API Response Envelope Types
import { z } from 'zod';

export const apiResponseSchema = z.object({
  success: z.literal(true),
  data: z.unknown(),
  meta: z
    .object({
      total: z.number().optional(),
      page: z.number().optional(),
      pageSize: z.number().optional(),
      totalPages: z.number().optional(),
    })
    .optional(),
});

export const apiErrorSchema = z.object({
  success: z.literal(false),
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.record(z.string(), z.array(z.string())).optional(),
  }),
});

export type ApiResponse<T = unknown> = Omit<z.infer<typeof apiResponseSchema>, 'data'> & {
  data: T;
};
export type ApiError = z.infer<typeof apiErrorSchema>;

// ─── Error Codes ─────────────────────────────────────────────────────

export const ErrorCodes = {
  AUTH_001: { status: 401, message: 'Invalid or expired token' },
  AUTH_002: { status: 403, message: 'Insufficient permissions' },
  AUTH_003: { status: 401, message: 'Invalid credentials' },
  TENANT_001: { status: 404, message: 'Tenant not found' },
  DOC_001: { status: 404, message: 'Document not found' },
  DOC_002: { status: 409, message: 'Document number conflict' },
  DOC_003: { status: 400, message: 'Invalid document state for action' },
  WF_001: { status: 400, message: 'Invalid workflow transition' },
  WF_002: { status: 403, message: 'Not authorized for this workflow action' },
  CONCURRENCY_001: { status: 409, message: 'Resource was modified by another user' },
  VALIDATION_001: { status: 422, message: 'Validation error' },
  INTERNAL_001: { status: 500, message: 'Internal server error' },
} as const;
