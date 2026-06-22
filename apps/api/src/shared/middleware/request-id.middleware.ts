// Request ID middleware — generates a unique ID for every request
// Used for log correlation, distributed tracing, and audit trails
// The ID is added to ctx and to the response header X-Request-ID
import type { Context, Next } from 'hono';
import crypto from 'crypto';

declare module 'hono' {
  interface ContextVariableMap {
    requestId: string;
  }
}

export const requestIdMiddleware = async (ctx: Context, next: Next) => {
  // Use X-Request-ID from upstream proxy if present, otherwise generate
  const existingId = ctx.req.header('X-Request-ID');
  const requestId = existingId || crypto.randomUUID();

  ctx.set('requestId', requestId);
  ctx.header('X-Request-ID', requestId);

  await next();
};
