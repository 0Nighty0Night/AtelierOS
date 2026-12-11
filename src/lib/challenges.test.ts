import { describe, expect, it } from 'vitest';
import {
  addDays,
  buildCalendar,
  currentStreak,
  isDayReachable,
  todayIso,
} from './challenges';

describe('addDays', () => {
  it('offset 0 zwraca tę samą datę', () => {
    expect(addDays('2026-01-01', 0)).toBe('2026-01-01');
  });

  it('przechodzi przez granicę miesiąca i roku', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-01-01', 30)).toBe('2026-01-31');
  });

  it('respektuje lata przestępne', () => {
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  });
});

describe('currentStreak', () => {
  it('zwraca 0 dla pustej listy', () => {
    expect(currentStreak([])).toBe(0);
  });

  it('zwraca 1 dla pojedynczego dnia', () => {
    expect(currentStreak([3])).toBe(1);
  });

  it('liczy najdłuższy ciąg kolejnych dni', () => {
    expect(currentStreak([1, 2, 3, 5, 6, 7, 8, 10])).toBe(4);
    expect(currentStreak([1, 3, 5])).toBe(1);
    expect(currentStreak([2, 3, 4])).toBe(3);
  });

  it('ignoruje duplikaty', () => {
    expect(currentStreak([1, 1, 2, 2, 3, 3])).toBe(3);
  });

  it('ignoruje wartości niecałkowite i ≤ 0', () => {
    expect(currentStreak([0, -1, 1.5, 2])).toBe(1);
    expect(currentStreak([1, 2, 2.5, 3])).toBe(3);
  });
});

describe('isDayReachable', () => {
  it('dzień 1 jest dostępny dopiero od startsAt', () => {
    expect(isDayReachable(1, 30, '2026-01-01', '2026-01-01')).toBe(true);
    expect(isDayReachable(1, 30, '2026-01-01', '2025-12-31')).toBe(false);
  });

  it('dzień N wymaga N-1 dni po starcie', () => {
    expect(isDayReachable(5, 30, '2026-01-01', '2026-01-04')).toBe(false);
    expect(isDayReachable(5, 30, '2026-01-01', '2026-01-05')).toBe(true);
    expect(isDayReachable(5, 30, '2026-01-01', '2026-01-20')).toBe(true);
  });

  it('odrzuca dni spoza okna 1..days', () => {
    expect(isDayReachable(0, 30, '2026-01-01', '2027-12-31')).toBe(false);
    expect(isDayReachable(31, 30, '2026-01-01', '2027-12-31')).toBe(false);
    expect(isDayReachable(1.5, 30, '2026-01-01', '2027-12-31')).toBe(false);
  });
});

describe('buildCalendar', () => {
  it('mapuje stany dla dni: przeszłe, dziś, przyszłe', () => {
    const cells = buildCalendar(5, '2026-01-01', '2026-01-03', [1, 2]);
    expect(cells).toHaveLength(5);
    expect(cells[0].state).toBe('past-done');
    expect(cells[1].state).toBe('past-done');
    expect(cells[2].state).toBe('today-open');
    expect(cells[3].state).toBe('future');
    expect(cells[4].state).toBe('future');
    expect(cells[2].isToday).toBe(true);
    expect(cells[3].canToggle).toBe(false);
  });

  it('dziś + odhaczone → today-done', () => {
    const cells = buildCalendar(3, '2026-01-01', '2026-01-01', [1]);
    expect(cells[0].state).toBe('today-done');
    expect(cells[0].canToggle).toBe(true);
  });

  it('przed startem wszystkie dni są future', () => {
    const cells = buildCalendar(5, '2026-01-10', '2026-01-01', []);
    expect(cells.every((c) => c.state === 'future')).toBe(true);
    expect(cells.every((c) => c.canToggle === false)).toBe(true);
  });

  it('dzień otwarty, ale nieodhaczony, jest past-open', () => {
    const cells = buildCalendar(5, '2026-01-01', '2026-01-05', [1, 3]);
    expect(cells[1].state).toBe('past-open');
    expect(cells[1].canToggle).toBe(true);
  });

  it('bezpiecznie traktuje days ≤ 0', () => {
    expect(buildCalendar(0, '2026-01-01', '2026-01-01', [])).toHaveLength(0);
    expect(buildCalendar(-3, '2026-01-01', '2026-01-01', [])).toHaveLength(0);
  });
});

describe('todayIso', () => {
  it('formatuje lokalną datę jako YYYY-MM-DD', () => {
    const date = new Date(2026, 0, 5);
    expect(todayIso(date)).toBe('2026-01-05');
  });

  it('dopełnia jednocyfrowe miesiące i dni', () => {
    expect(todayIso(new Date(2026, 8, 9))).toBe('2026-09-09');
  });
});
