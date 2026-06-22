// Structured JSON logger for production, pretty-print for development
// All logs include: timestamp, level, requestId, and optional fields
import { getConfig } from '../../config/index.js';

type LogLevel = 'error' | 'warn' | 'info' | 'debug';
const LEVEL_PRIORITY: Record<LogLevel, number> = {
  error: 0,
  warn: 1,
  info: 2,
  debug: 3,
};

function shouldLog(level: LogLevel): boolean {
  const config = getConfig();
  return LEVEL_PRIORITY[level] <= LEVEL_PRIORITY[config.LOG_LEVEL as LogLevel];
}

interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  requestId?: string;
  [key: string]: unknown;
}

function formatEntry(level: LogLevel, message: string, data?: Record<string, unknown>, requestId?: string): string {
  const entry: LogEntry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...(requestId ? { requestId } : {}),
    ...data,
  };

  const config = getConfig();

  // Pretty print in development for readability
  if (config.NODE_ENV === 'development') {
    const prefix = level === 'error' ? 'ERR' : level === 'warn' ? 'WRN' : level === 'info' ? 'INF' : 'DBG';
    const dataStr = data ? ` ${JSON.stringify(data)}` : '';
    return `[${entry.timestamp}] ${prefix} ${message}${dataStr}`;
  }

  // JSON in production for log aggregation (ELK, Datadog, etc.)
  return JSON.stringify(entry);
}

export const logger = {
  error: (message: string, data?: Record<string, unknown>, requestId?: string) => {
    if (shouldLog('error')) console.error(formatEntry('error', message, data, requestId));
  },
  warn: (message: string, data?: Record<string, unknown>, requestId?: string) => {
    if (shouldLog('warn')) console.warn(formatEntry('warn', message, data, requestId));
  },
  info: (message: string, data?: Record<string, unknown>, requestId?: string) => {
    if (shouldLog('info')) console.info(formatEntry('info', message, data, requestId));
  },
  debug: (message: string, data?: Record<string, unknown>, requestId?: string) => {
    if (shouldLog('debug')) console.debug(formatEntry('debug', message, data, requestId));
  },
};
