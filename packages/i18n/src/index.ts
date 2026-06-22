// @qms/i18n — shared i18n utilities, error codes, and locale constants
export { ErrorCodes, errorCodeToI18nKey } from './error-codes.js';
export type { ErrorCode } from './error-codes.js';
export {
  SUPPORTED_LOCALES,
  DEFAULT_LOCALE,
  LOCALE_LABELS,
  I18N_NAMESPACES,
  ALL_NAMESPACES,
  parseAcceptLanguage,
} from './locale.js';
export type { SupportedLocale, I18nNamespace } from './locale.js';
