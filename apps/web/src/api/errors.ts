// Frontend error code → i18n key mapping
// Backend returns { error: { code: "AUTH_003", message: "..." } }
// Frontend uses code to display localized message via i18next
import i18next from 'i18next';

/**
 * Map a backend error code to a localized user-facing message.
 * Falls back to the server-provided message if code is unknown.
 */
export function localizeApiError(
  code: string,
  serverMessage: string,
  params?: Record<string, string>,
): string {
  // Try the errors namespace with the code as key
  const t = i18next.getFixedT(null, 'errors');
  const localized = t(code, { ...params, defaultValue: serverMessage });
  return localized;
}

/**
 * Extract error info from an ofetch/FetchError or unknown error.
 * Returns localized message ready for display.
 */
export function getLocalizedErrorMessage(error: unknown): string {
  if (!error) return i18next.t('errors:generic');

  // ofetch wraps non-2xx responses as FetchError with .data
  const anyErr = error as any;

  if (anyErr?.data?.error) {
    const { code, message } = anyErr.data.error;
    return localizeApiError(code || 'INTERNAL_001', message || '');
  }

  if (anyErr?.response?.data?.error) {
    const { code, message } = anyErr.response.data.error;
    return localizeApiError(code || 'INTERNAL_001', message || '');
  }

  // Plain Error with message
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return i18next.t('errors:generic');
}
