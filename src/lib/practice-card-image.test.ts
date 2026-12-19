import { describe, expect, it } from 'vitest';
import { practiceCardStats } from './practice-card-image';

describe('practiceCardStats', () => {
  it('liczy dni i godziny tylko z ostatniego roku', () => {
    const s = practiceCardStats({
      today: '2026-12-19',
      sessions: [
        { date: '2026-12-19', minutes: 90 },
        { date: '2026-12-18', minutes: 30 },
        { date: '2020-01-01', minutes: 999 }, // poza oknem
      ],
    });
    expect(s).toEqual({ days: 2, hours: 2 });
  });
});
