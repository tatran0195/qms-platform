// RBAC middleware — permission-based access control
import type { Context, Next } from 'hono';
import { ForbiddenError } from './error.middleware.js';

interface RbacOptions {
  resource: string;
  action?: string;
}

export const rbacMiddleware = (options: RbacOptions) => {
  return async (ctx: Context, next: Next) => {
    const userPermissions: string[] = ctx.get('userPermissions') || [];
    const requiredPermission = options.action
      ? `${options.resource}:${options.action}`
      : `${options.resource}:read`;

    // Super admin bypasses all checks
    const userRoles: string[] = ctx.get('userRoles') || [];
    if (userRoles.includes('super_admin')) {
      await next();
      return;
    }

    // Check if user has the required permission
    if (!userPermissions.includes(requiredPermission)) {
      throw new ForbiddenError(
        `Insufficient permissions: ${requiredPermission}`,
      );
    }

    await next();
  };
};

// Convenience: check any of the given permissions
export const requireAnyPermission = (...permissions: string[]) => {
  return async (ctx: Context, next: Next) => {
    const userPermissions: string[] = ctx.get('userPermissions') || [];
    const userRoles: string[] = ctx.get('userRoles') || [];

    if (userRoles.includes('super_admin')) {
      await next();
      return;
    }

    const hasPermission = permissions.some((p) => userPermissions.includes(p));
    if (!hasPermission) {
      throw new ForbiddenError(
        `Insufficient permissions. Required: any of [${permissions.join(', ')}]`,
      );
    }

    await next();
  };
};
