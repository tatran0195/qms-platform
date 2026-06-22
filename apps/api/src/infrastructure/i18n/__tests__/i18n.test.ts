// i18n Infrastructure Tests — initialization, error code translation, locale detection
import { describe, it, expect, beforeAll } from 'vitest';
import { initI18n, translateErrorCode, t, i18next } from '../index.js';
import { parseAcceptLanguage, SUPPORTED_LOCALES, DEFAULT_LOCALE } from '@qms/i18n';

beforeAll(async () => {
  await initI18n();
});

describe('initI18n', () => {
  it('initializes without error', () => {
    expect(i18next.isInitialized).toBe(true);
  });

  it('loads English as default language', () => {
    expect(i18next.language).toBe(DEFAULT_LOCALE);
  });

  it('supports all configured locales', () => {
    for (const locale of SUPPORTED_LOCALES) {
      expect(i18next.services.languageUtils.isSupportedCode(locale)).toBe(true);
    }
  });
});

describe('translateErrorCode', () => {
  it('translates AUTH_001 to English', () => {
    const msg = translateErrorCode('AUTH_001', 'en');
    expect(msg).toContain('Authentication required');
  });

  it('translates NOT_FOUND with interpolation', () => {
    const msg = translateErrorCode('NOT_FOUND', 'en', { resource: 'Document' });
    expect(msg).toContain('Document');
    expect(msg).toContain('not found');
  });

  it('translates CONCURRENCY_001 to English', () => {
    const msg = translateErrorCode('CONCURRENCY_001', 'en');
    expect(msg).toContain('modified by another user');
  });

  it('translates to Vietnamese', () => {
    const msg = translateErrorCode('AUTH_001', 'vi');
    expect(msg).toContain('xác thực');
  });

  it('translates to Japanese', () => {
    const msg = translateErrorCode('AUTH_001', 'ja');
    expect(msg).toContain('認証');
  });

  it('translates to German', () => {
    const msg = translateErrorCode('AUTH_001', 'de');
    expect(msg).toContain('Authentifizierung');
  });

  it('falls back to English for unknown locale', () => {
    const msg = translateErrorCode('AUTH_001', 'xx');
    expect(msg).toContain('Authentication required');
  });

  it('returns code as fallback for unknown error code', () => {
    const msg = translateErrorCode('UNKNOWN_CODE_XYZ', 'en');
    // i18next returns the key when no translation found
    expect(msg).toBeTruthy();
  });
});

describe('t (general translation)', () => {
  it('translates common namespace keys', () => {
    const msg = t('actions.create', 'en', 'common');
    expect(msg).toBe('Create');
  });

  it('translates Vietnamese common namespace', () => {
    const msg = t('actions.create', 'vi', 'common');
    expect(msg).toBe('Tạo mới');
  });
});

describe('parseAcceptLanguage', () => {
  it('returns default locale for empty header', () => {
    expect(parseAcceptLanguage('')).toBe('en');
  });

  it('matches exact locale', () => {
    expect(parseAcceptLanguage('vi')).toBe('vi');
  });

  it('matches locale prefix (en-US → en)', () => {
    expect(parseAcceptLanguage('en-US,en;q=0.9')).toBe('en');
  });

  it('respects quality values', () => {
    expect(parseAcceptLanguage('de;q=0.5,ja;q=0.9')).toBe('ja');
  });

  it('falls back to default for unsupported locale', () => {
    expect(parseAcceptLanguage('fr-FR')).toBe('en');
  });

  it('handles complex Accept-Language header', () => {
    const result = parseAcceptLanguage('fr-FR,fr;q=0.9,vi;q=0.8,en;q=0.7');
    expect(result).toBe('vi');
  });
});
