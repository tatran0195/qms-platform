// Environment configuration with strict validation
// Fixes: FRONTEND_URL must not be wildcard/localhost in production (P0-1.4)
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),

  // Database
  DATABASE_URL: z.string().url(),
  DATABASE_POOL_SIZE: z.coerce.number().default(10),
  READ_DATABASE_URL: z.string().url().optional(),

  // JWT
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRY: z.string().default('24h'),

  // Frontend — MUST NOT be wildcard or localhost in production
  FRONTEND_URL: z
    .string()
    .url()
    .refine((url) => !url.includes('*'), {
      message: 'FRONTEND_URL must never contain a wildcard (*)',
    })
    .refine(
      (url) => {
        if (process.env.NODE_ENV === 'production') {
          const parsed = new URL(url);
          return parsed.hostname !== 'localhost' && parsed.hostname !== '127.0.0.1';
        }
        return true;
      },
      { message: 'FRONTEND_URL must not point to localhost in production' },
    )
    .default('http://localhost:5173'),

  // Storage
  STORAGE_PATH: z.string().default('./storage'),
  MAX_FILE_SIZE_MB: z.coerce.number().default(50),

  // Redis
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // SMTP
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),

  // Audit
  AUDIT_SECRET_KEY: z.string().min(32, 'AUDIT_SECRET_KEY must be at least 32 characters'),

  // CSRF
  CSRF_SECRET: z.string().min(32, 'CSRF_SECRET must be at least 32 characters'),

  // Logging
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),

  // Socket.IO
  SOCKET_CORS_ORIGIN: z.string().default('http://localhost:5173'),
});

export type Env = z.infer<typeof envSchema>;

let _config: Env | null = null;

export function getConfig(): Env {
  if (!_config) {
    _config = envSchema.parse(process.env);
  }
  return _config;
}

export function resetConfig(): void {
  _config = null;
}
