// Error codes — shared between frontend and backend
// Backend uses these codes in API responses; frontend maps to i18n keys
// Code format: DOMAIN_NUMBER (e.g., AUTH_001, DOC_003)

export const ErrorCodes = {
  // Authentication
  AUTH_001: 'AUTH_001', // Token invalid/expired/missing
  AUTH_002: 'AUTH_002', // Insufficient permissions
  AUTH_003: 'AUTH_003', // Invalid credentials / account inactive

  // Concurrency
  CONCURRENCY_001: 'CONCURRENCY_001', // Optimistic concurrency conflict

  // Validation
  VALIDATION_001: 'VALIDATION_001', // Input validation error

  // Not found
  NOT_FOUND: 'NOT_FOUND', // Generic not found

  // Internal
  INTERNAL_001: 'INTERNAL_001', // Unhandled server error

  // Tenant
  TENANT_001: 'TENANT_001', // Tenant missing/inactive/not found

  // Documents
  DOC_001: 'DOC_001', // Document creation failure
  DOC_002: 'DOC_002', // Document state conflict
  DOC_003: 'DOC_003', // Invalid state transition

  // Storage
  STORAGE_001: 'STORAGE_001', // File too large
  STORAGE_002: 'STORAGE_002', // File type not allowed
  STORAGE_003: 'STORAGE_003', // Invalid file path (path traversal)
  STORAGE_004: 'STORAGE_004', // File not found

  // Workflow
  WF_001: 'WF_001', // Workflow state/validation error

  // Rate limiting
  RATE_LIMIT_001: 'RATE_LIMIT_001', // Too many requests

  // URL
  URL_TOO_LONG: 'URL_TOO_LONG', // URL exceeds max length
} as const;

export type ErrorCode = (typeof ErrorCodes)[keyof typeof ErrorCodes];

/**
 * Map error code to i18n key.
 * Frontend: t(`errors:${i18nKey}`)
 * Backend: i18next.t(`errors:${i18nKey}`)
 */
export function errorCodeToI18nKey(code: string): string {
  // Direct mapping — error codes ARE the i18n keys
  return code;
}
