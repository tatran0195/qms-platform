// Health check routes — liveness and readiness probes
import { Hono } from 'hono';

export const healthRoutes = new Hono();

// GET /health — liveness probe (always returns 200 if process is alive)
healthRoutes.get('/', (ctx) => {
  return ctx.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: {
      rss: Math.round(process.memoryUsage().rss / 1024 / 1024),
      heapUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
      heapTotal: Math.round(process.memoryUsage().heapTotal / 1024 / 1024),
    },
  });
});

// GET /health/ready — readiness probe (checks all dependencies)
healthRoutes.get('/ready', async (ctx) => {
  const checks: Record<string, { status: string; latencyMs?: number; error?: string }> = {};

  // Check primary database
  try {
    const start = Date.now();
    const { getDb } = await import('../infrastructure/database/db.js');
    const db = getDb();
    await db.rawExecute('SELECT 1');
    checks.database = { status: 'ok', latencyMs: Date.now() - start };
  } catch (err) {
    checks.database = { status: 'error', error: (err as Error).message };
  }

  // Check read replica (if configured)
  try {
    const start = Date.now();
    const { getReadDb } = await import('../infrastructure/database/db.js');
    const readDb = getReadDb();
    // Only check replica if it's a different instance from primary
    if (readDb !== (await import('../infrastructure/database/db.js')).getDb()) {
      await readDb.rawExecute('SELECT 1');
      checks.readReplica = { status: 'ok', latencyMs: Date.now() - start };
    }
  } catch (err) {
    checks.readReplica = { status: 'error', error: (err as Error).message };
  }

  // Check Redis
  try {
    const start = Date.now();
    const { getEventBus } = await import('../infrastructure/event-bus/redis-event-bus.js');
    const eventBus = getEventBus();
    // If eventBus initializes, Redis is connected
    checks.redis = { status: 'ok', latencyMs: Date.now() - start };
  } catch (err) {
    checks.redis = { status: 'degraded', error: (err as Error).message };
  }

  // Determine overall status
  const hasErrors = Object.values(checks).some((c) => c.status === 'error');
  const overallStatus = hasErrors ? 'not_ready' : 'ready';
  const statusCode = hasErrors ? 503 : 200;

  return ctx.json({ status: overallStatus, checks }, statusCode);
});
