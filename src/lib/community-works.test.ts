import { describe, expect, it } from 'vitest';
import { canRate, formatAverage, scoreEntries, type CommunityWork } from './community-works';

const scores = {
  rater_count: 2,
  avg_anatomy: 7, avg_pose: 6.5, avg_line: 8, avg_color: 5, avg_light: 6, avg_detail: 9,
  total_avg: 6.92,
};

const work = (patch: Partial<CommunityWork> = {}): CommunityWork => ({
  id: 'w', user_id: 'author', caption: '', medium: null, status: 'open',
  created_at: '2026-12-01T00:00:00Z', image: null,
  author: { id: 'author', display_name: 'A', avatar_url: null },
  scores, rated_by_me: false, post_id: null, ...patch,
});

describe('scoreEntries', () => {
  it('mapuje 6 wymiarów w kolejności rubryki', () => {
    expect(scoreEntries(scores).map((e) => [e.key, e.value])).toEqual([
      ['anatomy', 7], ['pose', 6.5], ['line', 8], ['color', 5], ['light', 6], ['detail', 9],
    ]);
  });
  it('bez ocen nie rysuje pasków', () => {
    expect(scoreEntries({ ...scores, total_avg: null })).toEqual([]);
  });
});

describe('canRate', () => {
  it('cudza, otwarta, nieoceniona praca — tak', () => {
    expect(canRate(work(), 'viewer')).toBe(true);
  });
  it('własna, zamknięta, oceniona albo pełna — nie', () => {
    expect(canRate(work(), 'author')).toBe(false);
    expect(canRate(work({ status: 'closed' }), 'viewer')).toBe(false);
    expect(canRate(work({ rated_by_me: true }), 'viewer')).toBe(false);
    expect(canRate(work({ scores: { ...scores, rater_count: 25 } }), 'viewer')).toBe(false);
    expect(canRate(work(), null)).toBe(false);
  });
});

describe('formatAverage', () => {
  it('jedno miejsce po przecinku, w lokalnym formacie', () => {
    expect(formatAverage(6.92, 'pl')).toBe('6,9');
    expect(formatAverage(7, 'en')).toBe('7.0');
    expect(formatAverage(null, 'en')).toBe('—');
  });
});
