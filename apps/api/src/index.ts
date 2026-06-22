// Server entry point
import { serve } from '@hono/node-server';
import { app } from './app.js';
import { initSocketIO } from './infrastructure/socket/socket.js';
import { closeDb } from './infrastructure/database/db.js';
import { getConfig } from './config/index.js';
import { initI18n } from './infrastructure/i18n/index.js';

const config = getConfig();
const port = config.PORT;

// Initialize i18n before starting server (loads all locale files)
await initI18n();

const server = serve({
  fetch: app.fetch,
  port,
}, (info) => {
  console.log(`[QMS API] Server running on port ${info.port}`);
  console.log(`[QMS API] Environment: ${config.NODE_ENV}`);
  console.log(`[QMS API] CORS origin: ${config.FRONTEND_URL}`);
  console.log(`[QMS API] Read replica: ${config.READ_DATABASE_URL ? 'configured' : 'not configured'}`);
  console.log(`[QMS API] i18n initialized — locales: en, vi, ja, de`);
});

// Initialize Socket.IO on the same HTTP server
initSocketIO(server);

// Graceful shutdown — close connections before exiting
async function gracefulShutdown(signal: string) {
  console.log(`[QMS API] ${signal} received, shutting down gracefully...`);

  // Stop accepting new connections
  server.close(() => {
    console.log('[QMS API] HTTP server closed');
  });

  // Close database connections
  try {
    await closeDb();
    console.log('[QMS API] Database connections closed');
  } catch (err) {
    console.error('[QMS API] Error closing database:', err);
  }

  // Force exit after 10 seconds if cleanup hangs
  setTimeout(() => {
    console.error('[QMS API] Forced shutdown after timeout');
    process.exit(1);
  }, 10_000).unref?.();

  process.exit(0);
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Handle uncaught exceptions and unhandled rejections
process.on('uncaughtException', (err) => {
  console.error('[QMS API] Uncaught exception:', err);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

process.on('unhandledRejection', (reason) => {
  console.error('[QMS API] Unhandled rejection:', reason);
  // Don't crash on unhandled rejections — log and continue
  // This prevents a single bad promise from taking down the server
});
