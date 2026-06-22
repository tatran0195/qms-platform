// IAM Service — authentication, user management
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import type { Kysely } from 'kysely';
import type { Database } from '../../infrastructure/database/types.js';
import { getDb } from '../../infrastructure/database/db.js';
import { auditService } from '../audit/audit.service.js';
import { AppError, NotFoundError } from '../../shared/middleware/error.middleware.js';
import { getConfig } from '../../config/index.js';

const BCRYPT_ROUNDS = 12;

export class IamService {
  async login(email: string, password: string) {
    const db = getDb();
    const config = getConfig();

    const user = await db
      .selectFrom('users')
      .where('email', '=', email)
      .selectAll()
      .executeTakeFirst();

    if (!user) {
      throw new AppError('Invalid credentials', 401, 'AUTH_003');
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      throw new AppError('Invalid credentials', 401, 'AUTH_003');
    }

    if (user.status !== 'active') {
      throw new AppError('Account is not active', 403, 'AUTH_003');
    }

    // Get user's tenant mappings and roles
    const mappings = await db
      .selectFrom('user_tenant_mappings')
      .innerJoin('roles', 'roles.id', 'user_tenant_mappings.role_id')
      .where('user_tenant_mappings.user_id', '=', user.id)
      .selectAll()
      .execute();

    // Build JWT payload
    const defaultMapping = mappings.find((m) => m.is_default) || mappings[0];
    const roles = mappings.map((m) => m.name);
    const permissions = await this.getUserPermissions(mappings.map((m) => m.role_id));

    // Generate JWT (using simple base64 for now — replace with hono/jwt sign in production)
    const now = Math.floor(Date.now() / 1000);
    const payload = {
      sub: user.id,
      tenant: defaultMapping?.slug || '',
      roles,
      permissions: permissions.map((p) => `${p.resource}:${p.action}`),
      exp: now + 24 * 60 * 60, // 24h
      iat: now,
    };

    const token = this.signToken(payload, config.JWT_SECRET);
    const refreshToken = this.signToken(
      { sub: user.id, type: 'refresh', exp: now + 7 * 24 * 60 * 60, iat: now },
      config.JWT_SECRET,
    );

    // Update last login
    await db
      .updateTable('users')
      .set({ last_login_at: new Date() })
      .where('id', '=', user.id)
      .execute();

    return {
      token,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        username: user.username,
        displayName: user.display_name,
        department: user.department,
        jobTitle: user.job_title,
        avatarUrl: user.avatar_url,
      },
      tenant: defaultMapping
        ? { id: defaultMapping.tenant_id, slug: defaultMapping.slug, name: '' }
        : null,
      roles,
      permissions: permissions.map((p) => `${p.resource}:${p.action}`),
    };
  }

  async createUser(
    trx: Kysely<Database>,
    input: {
      email: string;
      username: string;
      password: string;
      displayName?: string;
      department?: string;
      jobTitle?: string;
      tenantId: string;
      roleId?: string;
    },
    createdBy: string,
  ) {
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

    const user = await trx
      .insertInto('users')
      .values({
        email: input.email,
        username: input.username,
        password_hash: passwordHash,
        display_name: input.displayName || null,
        department: input.department || null,
        job_title: input.jobTitle || null,
        status: 'active',
        version: 1,
      })
      .returningAll()
      .executeTakeFirst();

    if (!user) throw new AppError('Failed to create user', 500);

    // Create tenant mapping
    await trx
      .insertInto('user_tenant_mappings')
      .values({
        user_id: user.id,
        tenant_id: input.tenantId,
        role_id: input.roleId || null,
        is_default: true,
      })
      .execute();

    // Audit log (in same transaction!)
    await auditService.log(trx, {
      tenantId: input.tenantId,
      entityType: 'user',
      entityId: user.id,
      action: 'create',
      userId: createdBy,
      currentState: { email: user.email, username: user.username, status: user.status },
      description: `User ${user.username} created`,
      correlationId: crypto.randomUUID(),
    });

    return user;
  }

  async getUser(userId: string) {
    const db = getDb();
    const user = await db
      .selectFrom('users')
      .where('id', '=', userId)
      .selectAll()
      .executeTakeFirst();

    if (!user) throw new NotFoundError('User');

    return user;
  }

  async listUsers(tenantId: string, page = 1, pageSize = 20) {
    const db = getDb();
    const offset = (page - 1) * pageSize;

    const users = await db
      .selectFrom('users')
      .innerJoin('user_tenant_mappings', 'user_tenant_mappings.user_id', 'users.id')
      .where('user_tenant_mappings.tenant_id', '=', tenantId)
      .select([
        'users.id',
        'users.email',
        'users.username',
        'users.display_name',
        'users.department',
        'users.job_title',
        'users.status',
        'users.last_login_at',
        'users.created_at',
      ])
      .orderBy('users.created_at', 'desc')
      .limit(pageSize)
      .offset(offset)
      .execute();

    return users;
  }

  /**
   * Public access to user permissions — used by auth routes for refresh token rotation.
   */
  async getUserPermissions(roleIds: string[]) {
    if (roleIds.length === 0) return [];

    const db = getDb();
    return db
      .selectFrom('role_permissions')
      .innerJoin('permissions', 'permissions.id', 'role_permissions.permission_id')
      .where('role_permissions.role_id', 'in', roleIds)
      .select(['permissions.resource', 'permissions.action'])
      .execute();
  }

  /**
   * Public JWT signing — used by auth routes for refresh token rotation.
   */
  signTokenPublic(payload: Record<string, unknown>, secret: string): string {
    return this.signToken(payload, secret);
  }

  private signToken(payload: Record<string, unknown>, secret: string): string {
    // HS256 JWT signing with proper ESM crypto import
    const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
    const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
    const signature = crypto
      .createHmac('sha256', secret)
      .update(`${header}.${body}`)
      .digest('base64url');
    return `${header}.${body}.${signature}`;
  }
}

export const iamService = new IamService();
