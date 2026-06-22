// Supported locales and utilities
export const SUPPORTED_LOCALES = ['en', 'vi', 'ja', 'de'] as const;
export type SupportedLocale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: SupportedLocale = 'en';

export const LOCALE_LABELS: Record<SupportedLocale, string> = {
  en: 'English',
  vi: 'Tiếng Việt',
  ja: '日本語',
  de: 'Deutsch',
};

/**
 * Parse Accept-Language header and return the best matching locale.
 * Falls back to DEFAULT_LOCALE if no match.
 */
export function parseAcceptLanguage(header: string): SupportedLocale {
  if (!header) return DEFAULT_LOCALE;

  const languages = header
    .split(',')
    .map((part) => {
      const [lang, q] = part.trim().split(';q=');
      return { lang: lang.trim().toLowerCase(), q: q ? parseFloat(q) : 1 };
    })
    .sort((a, b) => b.q - a.q);

  for (const { lang } of languages) {
    // Exact match
    if ((SUPPORTED_LOCALES as readonly string[]).includes(lang)) {
      return lang as SupportedLocale;
    }
    // Language prefix match (e.g., 'en-US' → 'en')
    const prefix = lang.split('-')[0];
    if ((SUPPORTED_LOCALES as readonly string[]).includes(prefix)) {
      return prefix as SupportedLocale;
    }
  }

  return DEFAULT_LOCALE;
}

/**
 * Namespace constants for i18next
 */
export const I18N_NAMESPACES = {
  COMMON: 'common',
  AUTH: 'auth',
  DOCUMENTS: 'documents',
  PROJECTS: 'projects',
  TASKS: 'tasks',
  QUALITY: 'quality',
  TRAINING: 'training',
  KNOWLEDGE: 'knowledge',
  WORKFLOWS: 'workflows',
  NOTIFICATIONS: 'notifications',
  AUDIT: 'audit',
  ERRORS: 'errors',
} as const;

export type I18nNamespace = (typeof I18N_NAMESPACES)[keyof typeof I18N_NAMESPACES];

export const ALL_NAMESPACES = Object.values(I18N_NAMESPACES);
