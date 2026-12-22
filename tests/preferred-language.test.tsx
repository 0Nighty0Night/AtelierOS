import { describe, expect, it } from 'vitest';
import { preferredLanguage } from '@/lib/i18n/types';

describe('preferredLanguage', () => {
  it('picks Polish only when it is the first choice', () => {
    expect(preferredLanguage('pl-PL,pl;q=0.9,en;q=0.8')).toBe('pl');
    expect(preferredLanguage('pl')).toBe('pl');
    expect(preferredLanguage('en-US,en;q=0.9,pl;q=0.8')).toBe('en');
    expect(preferredLanguage(null)).toBe('en');
  });
});
