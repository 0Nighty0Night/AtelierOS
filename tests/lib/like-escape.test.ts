import { describe, it, expect } from 'vitest';
import { escapeLikePattern } from '@/lib/like-escape';

describe('escapeLikePattern', () => {
  it('escapes % so it matches a literal percent sign', () => {
    expect(escapeLikePattern('100%')).toBe('100\\%');
  });

  it('escapes _ so it matches a literal underscore', () => {
    expect(escapeLikePattern('a_b')).toBe('a\\_b');
  });

  it('escapes backslashes first-class (no self-unescaping)', () => {
    expect(escapeLikePattern('a\\%b')).toBe('a\\\\\\%b');
  });

  it('leaves plain text untouched', () => {
    expect(escapeLikePattern('anime styl')).toBe('anime styl');
  });

  it('returns an empty string unchanged', () => {
    expect(escapeLikePattern('')).toBe('');
  });

  it('escapes every wildcard in a mixed string', () => {
    expect(escapeLikePattern('%_%')).toBe('\\%\\_\\%');
  });
});
