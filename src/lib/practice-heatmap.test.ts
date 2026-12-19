import { describe, expect, it } from 'vitest';
import { buildYearGrid, levelFor } from './practice-heatmap';

describe('buildYearGrid', () => {
  const grid = buildYearGrid(
    [
      { date: '2026-12-19', minutes: 20 },
      { date: '2026-12-19', minutes: 15 },
      { date: '2025-12-24', minutes: 5 },
    ],
    '2026-12-19' // sobota
  );
  const cells = grid.flat();

  it('ma 53 tygodnie po 7 dni, zaczyna od poniedziałku', () => {
    expect(grid).toHaveLength(53);
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(new Date(grid[0][0].date + 'T00:00:00Z').getUTCDay()).toBe(1);
  });
  it('sumuje minuty z jednego dnia i nadaje poziom', () => {
    const c = cells.find((x) => x.date === '2026-12-19')!;
    expect(c.minutes).toBe(35);
    expect(c.level).toBe(3);
  });
  it('oznacza przyszłość tylko po dzisiejszym dniu', () => {
    expect(cells.find((x) => x.date === '2026-12-19')!.future).toBe(false);
    expect(cells.find((x) => x.date === '2026-12-20')!.future).toBe(true);
  });
  it('obejmuje dzień sprzed roku i nie ma duplikatów dat', () => {
    expect(cells.some((x) => x.date === '2025-12-24' && x.level === 1)).toBe(true);
    expect(new Set(cells.map((x) => x.date)).size).toBe(371);
  });
  it('progi poziomów', () => {
    expect([0, 1, 14, 15, 29, 30, 59, 60].map(levelFor)).toEqual([0, 1, 1, 2, 2, 3, 3, 4]);
  });
});
