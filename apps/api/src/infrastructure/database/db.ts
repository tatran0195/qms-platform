// Database connection & Kysely instance with read replica support
// Uses Kysely for type-safe, SQL-injection-proof queries
// READ_DATABASE_URL routes SELECT queries to a read replica when available
import { Kysely, PostgresDialect } from 'kysely';
import { Pool } from 'pg';
import type { Database } from './types.js';
import { getConfig } from '../../config/index.js';

let _db: Kysely<Database> | null = null;
let _readDb: Kysely<Database> | null = null;

/**
 * Get the primary database connection (for writes and transactional reads).
 */
export function getDb(): Kysely<Database> {
  if (!_db) {
    const config = getConfig();
    const pool = new Pool({
      connectionString: config.DATABASE_URL,
      max: config.DATABASE_POOL_SIZE,
    });

    _db = new Kysely<Database>({
      dialect: new PostgresDialect({ pool }),
      log(event) {
        if (config.LOG_LEVEL === 'debug' && event.level === 'query') {
          console.debug(`[SQL:primary] ${event.query.sql}`, event.query.parameters);
        }
      },
    });
  }
  return _db;
}

/**
 * Get the read replica database connection (for read-only queries).
 * Falls back to the primary connection if READ_DATABASE_URL is not configured.
 *
 * Usage in services:
 *   const db = getReadDb();  // routes to replica if available
 *   const data = await db.selectFrom('documents')...
 */
export function getReadDb(): Kysely<Database> {
  const config = getConfig();

  // If no read replica URL configured, fall back to primary
  if (!config.READ_DATABASE_URL) {
    return getDb();
  }

  if (!_readDb) {
    const pool = new Pool({
      connectionString: config.READ_DATABASE_URL,
      max: Math.ceil(config.DATABASE_POOL_SIZE / 2), // Half the pool for reads
    });

    _readDb = new Kysely<Database>({
      dialect: new PostgresDialect({ pool }),
      log(event) {
        if (config.LOG_LEVEL === 'debug' && event.level === 'query') {
          console.debug(`[SQL:replica] ${event.query.sql}`, event.query.parameters);
        }
      },
    });
  }
  return _readDb;
}

/**
 * Close all database connections gracefully.
 */
export async function closeDb(): Promise<void> {
  const promises: Promise<void>[] = [];
  if (_db) {
    promises.push(_db.destroy());
    _db = null;
  }
  if (_readDb) {
    promises.push(_readDb.destroy());
    _readDb = null;
  }
  await Promise.all(promises);
}

// Re-export the Database type for convenience
export type { Database } from './types.js';
