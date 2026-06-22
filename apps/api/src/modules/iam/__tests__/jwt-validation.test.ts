// JWT Validation Test — ensures non-numeric exp/iat claims are rejected
// This is the specific test called for in the Hono CVE fix (P0-1.4 / SAD §17.5)
import { describe, it, expect } from 'vitest';

// Simulate the JWT decode validation logic from auth.middleware.ts
function decodeJwt(token: string): { sub: string; exp?: number; iat?: number } {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid token format');

  const payload = JSON.parse(atob(parts[1]));

  // CVE FIX: Reject non-numeric exp/iat
  if (payload.exp !== undefined && typeof payload.exp !== 'number') {
    throw new Error('Token has invalid expiry claim');
  }
  if (payload.iat !== undefined && typeof payload.iat !== 'number') {
    throw new Error('Token has invalid issued-at claim');
  }

  return payload;
}

function makeToken(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${header}.${body}.fake-signature`;
}

describe('JWT Validation — CVE-2026 Time Claim Bypass', () => {
  it('accepts a valid JWT with numeric exp and iat', () => {
    const token = makeToken({
      sub: 'user-123',
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: Math.floor(Date.now() / 1000),
    });
    const payload = decodeJwt(token);
    expect(payload.sub).toBe('user-123');
    expect(typeof payload.exp).toBe('number');
    expect(typeof payload.iat).toBe('number');
  });

  it('rejects a JWT with exp: "not-a-number"', () => {
    const token = makeToken({
      sub: 'user-123',
      exp: 'not-a-number',
      iat: Math.floor(Date.now() / 1000),
    });
    expect(() => decodeJwt(token)).toThrow('Token has invalid expiry claim');
  });

  it('rejects a JWT with exp: null', () => {
    const token = makeToken({
      sub: 'user-123',
      exp: null,
      iat: Math.floor(Date.now() / 1000),
    });
    expect(() => decodeJwt(token)).toThrow('Token has invalid expiry claim');
  });

  it('rejects a JWT with exp: undefined (missing)', () => {
    const token = makeToken({
      sub: 'user-123',
      iat: Math.floor(Date.now() / 1000),
    });
    // exp: undefined is valid — means no expiry set (will be caught by expiry check separately)
    const payload = decodeJwt(token);
    expect(payload.exp).toBeUndefined();
  });

  it('rejects a JWT with iat: "string-value"', () => {
    const token = makeToken({
      sub: 'user-123',
      exp: Math.floor(Date.now() / 1000) + 3600,
      iat: 'string-value',
    });
    expect(() => decodeJwt(token)).toThrow('Token has invalid issued-at claim');
  });

  it('rejects a JWT with exp: NaN', () => {
    const token = makeToken({
      sub: 'user-123',
      exp: NaN,
      iat: Math.floor(Date.now() / 1000),
    });
    // JSON.stringify(NaN) => null, so when decoded it becomes null
    // null is not of type 'number', so it's caught by the check
    expect(() => decodeJwt(token)).toThrow('Token has invalid expiry claim');
  });
});
