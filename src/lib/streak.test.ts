import { describe, expect, it } from 'vitest';
import {
  daysAgoYmd,
  getStreakStatus,
  isStreakContinued,
  streakFromDays,
} from './streak';

describe('streakFromDays', () => {
  it('pusta lista → 0', () => {
    expect(streakFromDays([])).toEqual({ count: 0, lastDate: '' });
  });
  it('liczy kolejne dni i urywa na luce', () => {
    expect(
      streakFromDays([
        '2026-12-10',
        '2026-12-12',
        '2026-12-13',
        '2026-12-13',
        '2026-12-14',
      ])
    ).toEqual({
      count: 3,
      lastDate: '2026-12-14',
    });
  });
});

describe('gentle streak', () => {
  const ago = (n: number) => daysAgoYmd(n);

  it('keeps the streak after one missed day', () => {
    expect(isStreakContinued(ago(1))).toBe(true);
    expect(isStreakContinued(ago(2))).toBe(true);
  });

  it('breaks it after two missed days in a row', () => {
    expect(isStreakContinued(ago(3))).toBe(false);
    expect(isStreakContinued('')).toBe(false);
  });

  it('reports risk (not broken) inside the grace window', () => {
    expect(getStreakStatus({ count: 5, lastDate: ago(2) })).toBe('risk');
    expect(getStreakStatus({ count: 5, lastDate: ago(3) })).toBe('broken');
  });
});
