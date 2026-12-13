import { describe, it, expect } from 'vitest';
import { streakFromDates } from './practice-streak';

const TODAY = '2025-11-08';

describe('streakFromDates', () => {
  describe('empty input', () => {
    it('returns zeros', () => {
      expect(streakFromDates([], TODAY)).toEqual({ current: 0, best: 0 });
    });
  });

  describe('single day', () => {
    it('today counts as current=1', () => {
      expect(streakFromDates(['2025-11-08'], TODAY)).toEqual({
        current: 1,
        best: 1,
      });
    });
    it('yesterday counts as current=1 (day still recoverable)', () => {
      expect(streakFromDates(['2025-11-07'], TODAY)).toEqual({
        current: 1,
        best: 1,
      });
    });
    it('two days ago → current=0 but best=1', () => {
      expect(streakFromDates(['2025-11-06'], TODAY)).toEqual({
        current: 0,
        best: 1,
      });
    });
  });

  describe('consecutive run', () => {
    it('ending today', () => {
      expect(
        streakFromDates(['2025-11-06', '2025-11-07', '2025-11-08'], TODAY)
      ).toEqual({ current: 3, best: 3 });
    });
    it('ending yesterday', () => {
      expect(
        streakFromDates(['2025-11-05', '2025-11-06', '2025-11-07'], TODAY)
      ).toEqual({ current: 3, best: 3 });
    });
    it('ending two days ago → current=0', () => {
      expect(
        streakFromDates(['2025-11-04', '2025-11-05', '2025-11-06'], TODAY)
      ).toEqual({ current: 0, best: 3 });
    });
  });

  describe('gaps', () => {
    it('current is only the tail after the last gap', () => {
      expect(
        streakFromDates(
          [
            '2025-11-01',
            '2025-11-02',
            '2025-11-05',
            '2025-11-06',
            '2025-11-07',
          ],
          TODAY
        )
      ).toEqual({ current: 3, best: 3 });
    });
    it('historical best survives when current is broken', () => {
      expect(
        streakFromDates(
          [
            '2025-10-01',
            '2025-10-02',
            '2025-10-03',
            '2025-10-04',
            '2025-11-05',
          ],
          TODAY
        )
      ).toEqual({ current: 0, best: 4 });
    });
    it('current run is shorter than the historical best', () => {
      expect(
        streakFromDates(
          [
            '2025-09-01',
            '2025-09-02',
            '2025-09-03',
            '2025-09-04',
            '2025-09-05',
            '2025-11-07',
            '2025-11-08',
          ],
          TODAY
        )
      ).toEqual({ current: 2, best: 5 });
    });
  });

  describe('deduplication', () => {
    it('duplicates count as a single day', () => {
      expect(
        streakFromDates(
          ['2025-11-08', '2025-11-08', '2025-11-07', '2025-11-07'],
          TODAY
        )
      ).toEqual({ current: 2, best: 2 });
    });
  });

  describe('unsorted input', () => {
    it('same result as sorted input', () => {
      expect(
        streakFromDates(['2025-11-08', '2025-11-06', '2025-11-07'], TODAY)
      ).toEqual({ current: 3, best: 3 });
    });
  });

  describe('month boundary', () => {
    it('crosses end of October', () => {
      expect(
        streakFromDates(['2025-10-30', '2025-10-31', '2025-11-01'], TODAY)
      ).toEqual({ current: 0, best: 3 });
    });
  });

  describe('year boundary', () => {
    it('crosses New Year', () => {
      expect(
        streakFromDates(['2024-12-31', '2025-01-01'], '2025-01-01')
      ).toEqual({ current: 2, best: 2 });
    });
  });

  describe('custom today', () => {
    it('respects the injected today', () => {
      expect(
        streakFromDates(['2025-11-01', '2025-11-02'], '2025-11-02')
      ).toEqual({ current: 2, best: 2 });
    });
  });

  describe('invalid dates are ignored by neighbor check', () => {
    it('an invalid entry does not falsely extend a streak', () => {
      expect(
        streakFromDates(['2025-11-06', 'not-a-date', '2025-11-08'], TODAY)
      ).toEqual({ current: 1, best: 1 });
    });
  });
});
