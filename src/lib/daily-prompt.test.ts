import { describe, expect, it } from 'vitest';
import {
  dailyPrompt,
  dayNumber,
  promptDate,
  selectedPromptDay,
  PROMPT_WINDOW,
} from './daily-prompt';

describe('dailyPrompt', () => {
  it('daje to samo zadanie przez cały dzień (UTC)', () => {
    const a = dailyPrompt(new Date('2026-12-19T00:00:01Z'), 'pl');
    const b = dailyPrompt(new Date('2026-12-19T23:59:59Z'), 'pl');
    expect(a).toEqual(b);
  });
  it('zmienia się następnego dnia i nie powtarza przez 600 dni', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const p = dailyPrompt(new Date(Date.UTC(2026, 0, 1 + i)), 'en');
      seen.add(p.subject + '|' + p.twist);
    }
    expect(seen.size).toBe(600);
  });
  it('wersje językowe wskazują tę samą parę', () => {
    const d = new Date('2026-12-19T12:00:00Z');
    expect(dailyPrompt(d, 'pl').n).toBe(dailyPrompt(d, 'en').n);
  });
});

describe('selectedPromptDay', () => {
  const today = dayNumber(new Date('2026-12-20T00:00:00Z'));
  it('accepts dates within the cycle including the oldest day', () => {
    for (const n of [today, today - 1, today - PROMPT_WINDOW + 1]) {
      expect(selectedPromptDay(promptDate(n), today)).toBe(n);
    }
  });
  it('falls back to today for ambiguous, invalid, expired or future dates', () => {
    for (const date of [
      undefined,
      ['2026-12-19'],
      '2026-02-31',
      '2026-99-99',
      'bad',
      promptDate(today - PROMPT_WINDOW),
      '2026-12-21',
    ]) {
      expect(selectedPromptDay(date, today)).toBe(today);
    }
  });
});
