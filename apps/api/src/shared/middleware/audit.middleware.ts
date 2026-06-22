// Audit middleware — context-only (does NOT write to DB)
// Fixes: P0-1.2 (audit records must be written in the service transaction, not fire-and-forget)
// This middleware only sets context; the AuditService writes the actual record
import type { Context, Next } from 'hono';
import { v4 as uuidv4 } from 'uuid';

export const auditMiddleware = async (ctx: Context, next: Next) => {
  const correlationId = uuidv4();
  ctx.set('correlationId', correlationId);
  ctx.set('auditStartTime', Date.now());

  await next();

  // Only capture metadata for mutating requests (no DB write here!)
  const method = ctx.req.method;
  if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) {
    ctx.set('auditMeta', {
      method,
      path: ctx.req.path,
      statusCode: ctx.res.status,
      durationMs: Date.now() - ctx.get('auditStartTime'),
      userIp: ctx.req.header('x-forwarded-for') || ctx.req.header('x-real-ip'),
      userAgent: ctx.req.header('user-agent'),
    });
  }
};
