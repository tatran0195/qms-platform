// RBAC Middleware Tests — permission checking, super admin bypass
import { describe, it, expect, vi } from 'vitest';
import { rbacMiddleware, requireAnyPermission } from '../rbac.middleware.js';
import { ForbiddenError } from '../error.middleware.js';
import type { Context, Next } from 'hono';

function createMockContext(overrides: Record<string, any> = {}): Context {
  return {
    get: (key: string) => overrides[key],
  } as unknown as Context;
}

const next = vi.fn().mockResolvedValue(undefined);

describe('rbacMiddleware', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows access when user has the required permission', async () => {
    const ctx = createMockContext({
      userPermissions: ['documents:read', 'documents:create'],
      userRoles: ['editor'],
    });

    const middleware = rbacMiddleware({ resource: 'documents', action: 'read' });
    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });

  it('blocks access when user lacks the required permission', async () => {
    const ctx = createMockContext({
      userPermissions: ['documents:read'],
      userRoles: ['viewer'],
    });

    const middleware = rbacMiddleware({ resource: 'documents', action: 'delete' });

    await expect(middleware(ctx, next)).rejects.toThrow(ForbiddenError);
    expect(next).not.toHaveBeenCalled();
  });

  it('super_admin bypasses all permission checks', async () => {
    const ctx = createMockContext({
      userPermissions: [],
      userRoles: ['super_admin'],
    });

    const middleware = rbacMiddleware({ resource: 'users', action: 'delete' });
    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });

  it('defaults to "read" action when none specified', async () => {
    const ctx = createMockContext({
      userPermissions: ['projects:read'],
      userRoles: [],
    });

    const middleware = rbacMiddleware({ resource: 'projects' });
    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });

  it('blocks when no permissions are set', async () => {
    const ctx = createMockContext({
      userPermissions: [],
      userRoles: [],
    });

    const middleware = rbacMiddleware({ resource: 'documents', action: 'read' });

    await expect(middleware(ctx, next)).rejects.toThrow(ForbiddenError);
  });
});

describe('requireAnyPermission', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('allows access when user has any of the required permissions', async () => {
    const ctx = createMockContext({
      userPermissions: ['documents:read'],
      userRoles: [],
    });

    const middleware = requireAnyPermission('documents:read', 'documents:write');
    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });

  it('blocks when user has none of the required permissions', async () => {
    const ctx = createMockContext({
      userPermissions: ['tasks:read'],
      userRoles: [],
    });

    const middleware = requireAnyPermission('documents:read', 'documents:write');

    await expect(middleware(ctx, next)).rejects.toThrow(ForbiddenError);
  });

  it('super_admin bypasses requireAnyPermission', async () => {
    const ctx = createMockContext({
      userPermissions: [],
      userRoles: ['super_admin'],
    });

    const middleware = requireAnyPermission('admin:full');
    await middleware(ctx, next);

    expect(next).toHaveBeenCalled();
  });
});
