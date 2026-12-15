import { describe, expect, it } from 'vitest';
import { streakFromDays } from './streak';

describe('streakFromDays', () => {
  it('pusta lista → 0', () => {
    expect(streakFromDays([])).toEqual({ count: 0, lastDate: '' });
  });
  it('liczy kolejne dni i urywa na luce', () => {
    expect(streakFromDays(['2026-12-10', '2026-12-12', '2026-12-13', '2026-12-13', '2026-12-14'])).toEqual({
      count: 3,
      lastDate: '2026-12-14',
    });
  });
});
