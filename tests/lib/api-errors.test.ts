import { describe, it, expect, vi } from 'vitest';

// `api-errors.ts` begins with `import 'server-only'`, which throws outside a
// React Server Component context — including under vitest / jsdom. Stub it
// out so the pure helpers can be exercised in a plain Node environment.
// `vi.mock` is hoisted above the imports below by vitest itself.
vi.mock('server-only', () => ({}));

import {
  AI_BAD_KEY,
  AI_BAD_MODEL,
  AI_OVERLOADED,
  AI_QUOTA_EXCEEDED,
  GENERIC_ERROR,
  extractHttpStatus,
  mapAiStatusToHttp,
  redactSecret,
} from '@/lib/api-errors';

describe('redactSecret', () => {
  it('replaces the secret with [REDACTED]', () => {
    expect(redactSecret('invalid key sk-1234567890', 'sk-1234567890')).toBe(
      'invalid key [REDACTED]'
    );
  });

  it('replaces every occurrence', () => {
    expect(redactSecret('x sk-ABC y sk-ABC z', 'sk-ABC')).toBe(
      'x [REDACTED] y [REDACTED] z'
    );
  });

  it('leaves the text untouched when the secret is null, undefined or empty', () => {
    const text = 'no secret here';
    expect(redactSecret(text, null)).toBe(text);
    expect(redactSecret(text, undefined)).toBe(text);
    expect(redactSecret(text, '')).toBe(text);
  });

  it('ignores secrets shorter than 4 characters to avoid false positives', () => {
    // Rationale captured in code: redacting "a" would mangle every message.
    expect(redactSecret('a quick brown fox', 'a')).toBe('a quick brown fox');
    expect(redactSecret('abc', 'abc')).toBe('abc');
  });

  it('redacts a 4-character secret (boundary case)', () => {
    expect(redactSecret('x abc1 y', 'abc1')).toBe('x [REDACTED] y');
  });
});

describe('extractHttpStatus', () => {
  it('returns 0 for null/undefined/primitives without status', () => {
    expect(extractHttpStatus(null)).toBe(0);
    expect(extractHttpStatus(undefined)).toBe(0);
    expect(extractHttpStatus('something happened')).toBe(0);
    expect(extractHttpStatus(42)).toBe(0);
  });

  it('extracts a status from a string containing a trusted code', () => {
    expect(extractHttpStatus('request failed with 429')).toBe(429);
  });

  it('extracts a status from an object with a numeric status field', () => {
    expect(extractHttpStatus({ status: 503 })).toBe(503);
    expect(extractHttpStatus({ statusCode: 404 })).toBe(404);
    expect(extractHttpStatus({ httpStatus: 401 })).toBe(401);
  });

  it('extracts a status from a stringified status field', () => {
    expect(extractHttpStatus({ code: '429' })).toBe(429);
  });

  it('extracts a status from a nested `response.status`', () => {
    expect(extractHttpStatus({ response: { status: 429 } })).toBe(429);
  });

  it('falls back to message extraction', () => {
    expect(extractHttpStatus({ message: 'HTTP 401 Unauthorized' })).toBe(401);
  });

  it('ignores numbers that are not valid HTTP status codes', () => {
    expect(extractHttpStatus({ status: 999 })).toBe(0);
    expect(extractHttpStatus({ status: 42 })).toBe(0);
  });

  it('ignores non-HTTP-shaped strings', () => {
    expect(extractHttpStatus({ code: 'ENOTFOUND' })).toBe(0);
  });
});

describe('mapAiStatusToHttp', () => {
  it('maps 503 to AI_OVERLOADED', () => {
    expect(mapAiStatusToHttp(503)).toEqual({
      status: 503,
      message: AI_OVERLOADED,
    });
  });

  it('maps 429 to AI_QUOTA_EXCEEDED', () => {
    expect(mapAiStatusToHttp(429)).toEqual({
      status: 429,
      message: AI_QUOTA_EXCEEDED,
    });
  });

  it('maps 404 to AI_BAD_MODEL', () => {
    expect(mapAiStatusToHttp(404)).toEqual({
      status: 404,
      message: AI_BAD_MODEL,
    });
  });

  it('collapses 401 and 403 to 401 + AI_BAD_KEY', () => {
    expect(mapAiStatusToHttp(401)).toEqual({
      status: 401,
      message: AI_BAD_KEY,
    });
    expect(mapAiStatusToHttp(403)).toEqual({
      status: 401,
      message: AI_BAD_KEY,
    });
  });

  it('falls back to 500 + GENERIC_ERROR for anything else', () => {
    expect(mapAiStatusToHttp(0)).toEqual({
      status: 500,
      message: GENERIC_ERROR,
    });
    expect(mapAiStatusToHttp(502)).toEqual({
      status: 500,
      message: GENERIC_ERROR,
    });
    expect(mapAiStatusToHttp(418)).toEqual({
      status: 500,
      message: GENERIC_ERROR,
    });
  });
});
