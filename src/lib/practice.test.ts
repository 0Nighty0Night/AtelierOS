import { describe, it, expect } from 'vitest';
import {
  MINUTES_MAX,
  NOTE_MAX,
  groupByMonth,
  isNotFuture,
  isValidDate,
  minutesInMonth,
  monthKey,
  sessionsCountKey,
  todayIso,
  validatePracticeDraft,
  type PracticeDraft,
} from './practice';

describe('isValidDate', () => {
  it('accepts valid ISO dates', () => {
    expect(isValidDate('2025-11-08')).toBe(true);
    expect(isValidDate('2024-02-29')).toBe(true); // rok przestępny
    expect(isValidDate('2025-01-01')).toBe(true);
    expect(isValidDate('2025-12-31')).toBe(true);
  });

  it('rejects malformed input', () => {
    expect(isValidDate('')).toBe(false);
    expect(isValidDate('2025-1-1')).toBe(false);
    expect(isValidDate('08/11/2025')).toBe(false);
    expect(isValidDate('2025-11-08T12:00:00')).toBe(false);
  });

  it('rejects impossible dates', () => {
    expect(isValidDate('2025-02-30')).toBe(false);
    expect(isValidDate('2025-13-01')).toBe(false);
    expect(isValidDate('2025-04-31')).toBe(false);
    expect(isValidDate('2023-02-29')).toBe(false);
    expect(isValidDate('2025-00-10')).toBe(false);
    expect(isValidDate('2025-11-00')).toBe(false);
  });
});

describe('isNotFuture', () => {
  const now = new Date(2025, 10, 8, 15, 0, 0); // lokalne 8 XI 2025, 15:00

  it('accepts today', () => {
    expect(isNotFuture('2025-11-08', now)).toBe(true);
  });
  it('accepts the past', () => {
    expect(isNotFuture('2025-11-01', now)).toBe(true);
    expect(isNotFuture('2024-12-31', now)).toBe(true);
  });
  it('rejects the future', () => {
    expect(isNotFuture('2025-11-09', now)).toBe(false);
    expect(isNotFuture('2026-01-01', now)).toBe(false);
  });
  it('rejects invalid dates', () => {
    expect(isNotFuture('not-a-date', now)).toBe(false);
  });
});

describe('todayIso', () => {
  it('formats the LOCAL Y-M-D', () => {
    const d = new Date(2025, 10, 8, 23, 30, 0); // 23:30 czasu lokalnego
    expect(todayIso(d)).toBe('2025-11-08');
  });
  it('pads to two digits', () => {
    const d = new Date(2025, 0, 5, 9, 0, 0); // 5 I 2025
    expect(todayIso(d)).toBe('2025-01-05');
  });
});

describe('monthKey', () => {
  it('takes the YYYY-MM prefix', () => {
    expect(monthKey('2025-11-08')).toBe('2025-11');
    expect(monthKey('2024-01-01')).toBe('2024-01');
  });
});

describe('minutesInMonth', () => {
  it('sums minutes within the given month', () => {
    const sessions = [
      { date: '2025-11-01', minutes: 10 },
      { date: '2025-11-08', minutes: 25 },
      { date: '2025-10-31', minutes: 100 },
      { date: '2025-12-01', minutes: 5 },
    ];
    expect(minutesInMonth(sessions, '2025-11')).toBe(35);
  });
  it('returns 0 for empty months', () => {
    expect(minutesInMonth([], '2025-11')).toBe(0);
    expect(
      minutesInMonth([{ date: '2025-10-01', minutes: 5 }], '2025-11')
    ).toBe(0);
  });
});

describe('groupByMonth', () => {
  it('groups by month, sorted descending, and sorts sessions within', () => {
    const sessions = [
      { id: 'a', date: '2025-11-01' },
      { id: 'b', date: '2025-11-08' },
      { id: 'c', date: '2025-10-15' },
      { id: 'd', date: '2025-12-01' },
    ];
    const grouped = groupByMonth(sessions);
    expect([...grouped.keys()]).toEqual(['2025-12', '2025-11', '2025-10']);
    expect((grouped.get('2025-11') ?? []).map((s) => s.id)).toEqual([
      'b',
      'a',
    ]);
    expect((grouped.get('2025-12') ?? []).map((s) => s.id)).toEqual(['d']);
  });

  it('returns an empty map when there are no sessions', () => {
    expect(groupByMonth([]).size).toBe(0);
  });
});

describe('validatePracticeDraft', () => {
  const now = new Date(2025, 10, 8, 12, 0, 0);

  const base: PracticeDraft = {
    date: '2025-11-08',
    minutes: 25,
    skill_ids: ['anatomy'],
    note: '',
    mood: null,
  };

  it('accepts a valid draft', () => {
    expect(validatePracticeDraft(base, now)).toBeNull();
  });

  it('rejects bad date', () => {
    expect(validatePracticeDraft({ ...base, date: '2025-11-30' }, now)).toEqual({
      code: 'date',
    });
    expect(validatePracticeDraft({ ...base, date: 'nope' }, now)).toEqual({
      code: 'date',
    });
  });

  it('rejects minutes out of range or non-integer', () => {
    expect(validatePracticeDraft({ ...base, minutes: 0 }, now)).toEqual({
      code: 'minutes',
    });
    expect(
      validatePracticeDraft({ ...base, minutes: MINUTES_MAX + 1 }, now)
    ).toEqual({ code: 'minutes' });
    expect(validatePracticeDraft({ ...base, minutes: 1.5 }, now)).toEqual({
      code: 'minutes',
    });
    expect(validatePracticeDraft({ ...base, minutes: -4 }, now)).toEqual({
      code: 'minutes',
    });
  });

  it('requires at least one skill', () => {
    expect(validatePracticeDraft({ ...base, skill_ids: [] }, now)).toEqual({
      code: 'skills',
    });
  });

  it('caps note length', () => {
    expect(
      validatePracticeDraft(
        { ...base, note: 'x'.repeat(NOTE_MAX + 1) },
        now
      )
    ).toEqual({ code: 'note' });
    expect(
      validatePracticeDraft({ ...base, note: 'x'.repeat(NOTE_MAX) }, now)
    ).toBeNull();
  });

  it('rejects bad mood', () => {
    expect(validatePracticeDraft({ ...base, mood: 0 }, now)).toEqual({
      code: 'mood',
    });
    expect(validatePracticeDraft({ ...base, mood: 6 }, now)).toEqual({
      code: 'mood',
    });
    expect(validatePracticeDraft({ ...base, mood: 2.5 }, now)).toEqual({
      code: 'mood',
    });
    expect(validatePracticeDraft({ ...base, mood: 3 }, now)).toBeNull();
  });

  it('returns the FIRST failing rule', () => {
    // Zła data + złe minuty → data, bo kolejność reguł jest stała.
    expect(
      validatePracticeDraft(
        { ...base, date: '2030-01-01', minutes: 0, skill_ids: [] },
        now
      )
    ).toEqual({ code: 'date' });
  });
});

describe('sessionsCountKey', () => {
  it('returns the singular form for 1', () => {
    expect(sessionsCountKey(1)).toBe('practice.sessionsCountOne');
  });
  it('returns the few form for 2–4', () => {
    expect(sessionsCountKey(2)).toBe('practice.sessionsCountFew');
    expect(sessionsCountKey(3)).toBe('practice.sessionsCountFew');
    expect(sessionsCountKey(4)).toBe('practice.sessionsCountFew');
  });
  it('returns the many form for 0 and 5+', () => {
    expect(sessionsCountKey(0)).toBe('practice.sessionsCountMany');
    expect(sessionsCountKey(5)).toBe('practice.sessionsCountMany');
    expect(sessionsCountKey(11)).toBe('practice.sessionsCountMany');
    expect(sessionsCountKey(21)).toBe('practice.sessionsCountMany');
  });
  it('treats 12–14 as many', () => {
    expect(sessionsCountKey(12)).toBe('practice.sessionsCountMany');
    expect(sessionsCountKey(13)).toBe('practice.sessionsCountMany');
    expect(sessionsCountKey(14)).toBe('practice.sessionsCountMany');
  });
  it('returns few for 22–24 (mod10 in 2–4, mod100 outside 12–14)', () => {
    expect(sessionsCountKey(22)).toBe('practice.sessionsCountFew');
    expect(sessionsCountKey(23)).toBe('practice.sessionsCountFew');
    expect(sessionsCountKey(24)).toBe('practice.sessionsCountFew');
  });
});
