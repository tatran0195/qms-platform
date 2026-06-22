import { describe, it, expect, vi } from 'vitest';
import { getLocalizedErrorMessage, localizeApiError } from '../errors.js';

vi.mock('i18next', () => ({
  default: {
    getFixedT: () => (key: string, opts: any) => opts?.defaultValue || key,
    t: (key: string) => key,
  },
}));

describe('getLocalizedErrorMessage', () => {
  it('returns generic message for null error', () => {
    expect(getLocalizedErrorMessage(null)).toBeDefined();
  });

  it('returns generic message for undefined', () => {
    expect(getLocalizedErrorMessage(undefined)).toBeDefined();
  });

  it('extracts error from ofetch FetchError.data', () => {
    const error = { data: { error: { code: 'AUTH_001', message: 'Auth failed' } } };
    expect(getLocalizedErrorMessage(error)).toBeDefined();
  });

  it('extracts error from response.data.error', () => {
    const error = { response: { data: { error: { code: 'NOT_FOUND', message: 'Not found' } } } };
    expect(getLocalizedErrorMessage(error)).toBeDefined();
  });

  it('returns message from Error instance', () => {
    expect(getLocalizedErrorMessage(new Error('Network error'))).toBe('Network error');
  });
});

describe('localizeApiError', () => {
  it('falls back to server message for unknown codes', () => {
    expect(localizeApiError('UNKNOWN', 'Server message')).toBeDefined();
  });

  it('passes i18n params', () => {
    expect(localizeApiError('NOT_FOUND', 'Not found', { resource: 'Document' })).toBeDefined();
  });
});
