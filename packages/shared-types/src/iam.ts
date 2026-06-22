// IAM Domain Types
import { z } from 'zod';

// ─── Enums ───────────────────────────────────────────────────────────

export const TenantStatus = z.enum(['active', 'suspended', 'inactive']);
export const UserStatus = z.enum(['active', 'inactive', 'suspended']);
export const PermissionAction = z.enum([
  'create',
  'read',
  'update',
  'delete',
  'approve',
  'reject',
  'assign',
  'export',
  'import',
  'admin',
]);

// ─── Schemas ─────────────────────────────────────────────────────────

export const tenantSchema = z.object({
  id: z.string().uuid(),
  name: z.string().min(1).max(255),
  slug: z.string().min(1).max(100),
  code: z.string().min(1).max(50),
  status: TenantStatus,
  settings: z.record(z.string(), z.unknown()).default({}),
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const userSchema = z.object({
  id: z.string().uuid(),
  email: z.string().email(),
  username: z.string().min(1).max(100),
  displayName: z.string().max(255).optional(),
  avatarUrl: z.string().url().optional(),
  department: z.string().max(255).optional(),
  jobTitle: z.string().max(255).optional(),
  employeeId: z.string().max(50).optional(),
  phone: z.string().max(50).optional(),
  status: UserStatus,
  version: z.number().int().positive().default(1),
  lastLoginAt: z.date().optional(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const roleSchema = z.object({
  id: z.string().uuid(),
  tenantId: z.string().uuid().nullable(),
  name: z.string().min(1).max(100),
  slug: z.string().min(1).max(100),
  description: z.string().optional(),
  isSystem: z.boolean().default(false),
  version: z.number().int().positive().default(1),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export const permissionSchema = z.object({
  id: z.string().uuid(),
  resource: z.string().min(1).max(100),
  action: PermissionAction,
  description: z.string().optional(),
  isSystem: z.boolean().default(true),
  createdAt: z.date(),
});

export const userTenantMappingSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  tenantId: z.string().uuid(),
  roleId: z.string().uuid().optional(),
  isDefault: z.boolean().default(false),
  createdAt: z.date(),
  updatedAt: z.date(),
});

// ─── Inferred Types ──────────────────────────────────────────────────

export type Tenant = z.infer<typeof tenantSchema>;
export type User = z.infer<typeof userSchema>;
export type Role = z.infer<typeof roleSchema>;
export type Permission = z.infer<typeof permissionSchema>;
export type UserTenantMapping = z.infer<typeof userTenantMappingSchema>;

// ─── API Types ───────────────────────────────────────────────────────

export const loginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

export const loginResponseSchema = z.object({
  success: z.literal(true),
  data: z.object({
    user: userSchema,
    tenant: z.object({ id: z.string().uuid(), slug: z.string(), name: z.string() }),
  }),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type LoginResponse = z.infer<typeof loginResponseSchema>;

// ─── JWT Payload ─────────────────────────────────────────────────────

export const jwtPayloadSchema = z.object({
  sub: z.string().uuid(),
  tenant: z.string(),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
  exp: z.number(), // must be numeric — Hono CVE fix validates this
  iat: z.number(),
});

export type JwtPayload = z.infer<typeof jwtPayloadSchema>;

// ─── Role Definitions ────────────────────────────────────────────────

export const SYSTEM_ROLES = [
  'super_admin',
  'tenant_admin',
  'qa_manager',
  'qa_auditor',
  'project_manager',
  'team_lead',
  'engineer',
  'developer',
  'reviewer',
  'approver',
  'document_owner',
  'viewer',
  'auditor_external',
  'customer',
] as const;

export type SystemRole = (typeof SYSTEM_ROLES)[number];
