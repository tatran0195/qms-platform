// Backend i18n — i18next with file-system backend for server-side translations
import i18next from 'i18next';
import FsBackend from 'i18next-fs-backend';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { ALL_NAMESPACES, DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@qms/i18n';
import { existsSync } from 'fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Resolve locale files path — works in both source (tsx/vitest) and compiled (dist/) modes
// Source: apps/api/src/infrastructure/i18n/index.ts → 5 levels up to monorepo root
// Dist:   apps/api/dist/infrastructure/i18n/index.js → 5 levels up to monorepo root
function resolveLocalesPath(): string {
  const candidates = [
    // From source (src/infrastructure/i18n/) or dist (dist/infrastructure/i18n/)
    join(__dirname, '..', '..', '..', '..', '..', 'packages', 'i18n', 'src', 'locales'),
    // Fallback: relative to cwd (for test environments)
    join(process.cwd(), '..', '..', 'packages', 'i18n', 'src', 'locales'),
    // Another fallback: from api package root
    join(__dirname, '..', '..', '..', '..', 'packages', 'i18n', 'src', 'locales'),
  ];

  for (const candidate of candidates) {
    if (existsSync(join(candidate, 'en', 'errors.json'))) {
      return candidate;
    }
  }

  // Last resort — log warning and return first candidate (i18next will fall back to keys)
  console.warn('[i18n] Could not find locale files. Tried:', candidates);
  return candidates[0];
}

const LOCALES_PATH = resolveLocalesPath();

let initialized = false;

export async function initI18n(): Promise<void> {
  if (initialized) return;

  await i18next.use(FsBackend).init({
    // Load all supported locales
    supportedLngs: [...SUPPORTED_LOCALES, 'dev'],
    preload: [...SUPPORTED_LOCALES],
    fallbackLng: DEFAULT_LOCALE,
    lng: DEFAULT_LOCALE,

    // Namespaces
    ns: ALL_NAMESPACES,
    defaultNS: 'common',

    // File system backend configuration
    backend: {
      loadPath: `${LOCALES_PATH}/{{lng}}/{{ns}}.json`,
    },

    // Options
    interpolation: {
      escapeValue: false, // API responses don't need HTML escaping
    },
    saveMissing: false,
    returnEmptyString: false,
  });

  initialized = true;
}

/**
 * Get a translated message for an error code.
 * Falls back to English if the code is not found in the requested locale.
 */
export function translateErrorCode(
  code: string,
  locale: string = DEFAULT_LOCALE,
  params?: Record<string, string>,
): string {
  return i18next.getFixedT(locale, 'errors')(code, params);
}

/**
 * Get a translated message in any namespace.
 */
export function t(
  key: string,
  locale: string = DEFAULT_LOCALE,
  namespace?: string,
  params?: Record<string, string>,
): string {
  const ns = namespace || 'common';
  return i18next.getFixedT(locale, ns)(key, params);
}

export { i18next };
