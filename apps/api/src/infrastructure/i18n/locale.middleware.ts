// Locale detection middleware — reads Accept-Language header,
// resolves to supported locale, stores on context for downstream use
import type { Context, Next } from 'hono';
import { parseAcceptLanguage, SUPPORTED_LOCALES, DEFAULT_LOCALE, type SupportedLocale } from '@qms/i18n';

// Extend Hono's context type for locale
declare module 'hono' {
  interface ContextVariableMap {
    locale: SupportedLocale;
  }
}

/**
 * Detect locale from Accept-Language header and store on context.
 * Also supports explicit `?lang=xx` query parameter for API consumers.
 *
 * Usage: `ctx.get('locale')` anywhere downstream.
 */
export async function localeMiddleware(ctx: Context, next: Next) {
  // 1. Check explicit query param (useful for API testing)
  const queryLang = ctx.req.query('lang');
  if (queryLang && (SUPPORTED_LOCALES as readonly string[]).includes(queryLang)) {
    ctx.set('locale', queryLang as SupportedLocale);
    await next();
    return;
  }

  // 2. Check Accept-Language header
  const acceptLanguage = ctx.req.header('Accept-Language') || '';
  const locale = parseAcceptLanguage(acceptLanguage);
  ctx.set('locale', locale);

  await next();
}
