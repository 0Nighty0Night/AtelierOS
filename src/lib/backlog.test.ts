import { describe, expect, it } from 'vitest';
import {
  POSITION_STEP,
  nextPosition,
  reorderPositions,
  sortBacklog,
  splitDone,
  tiltDeg,
  type BacklogItem,
} from './backlog';

/** Fabryka z sensownymi defaultami — testy nadpisują tylko istotne pola. */
function item(overrides: Partial<BacklogItem> = {}): BacklogItem {
  return {
    id: 'a',
    user_id: 'u',
    title: 'x',
    note: null,
    position: POSITION_STEP,
    pinned: false,
    done_at: null,
    created_at: '2024-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('sortBacklog', () => {
  it('puts pinned first, then by position', () => {
    const list = [
      item({ id: 'a', pinned: false, position: 100 }),
      item({ id: 'b', pinned: true, position: 300 }),
      item({ id: 'c', pinned: false, position: 200 }),
    ];
    expect(sortBacklog(list).map((i) => i.id)).toEqual(['b', 'a', 'c']);
  });

  it('breaks ties by created_at', () => {
    const list = [
      item({ id: 'a', position: 100, created_at: '2024-02-01T00:00:00Z' }),
      item({ id: 'b', position: 100, created_at: '2024-01-01T00:00:00Z' }),
    ];
    expect(sortBacklog(list).map((i) => i.id)).toEqual(['b', 'a']);
  });
});

describe('splitDone', () => {
  it('separates done items, keeping order in each group', () => {
    const list = [
      item({ id: 'a', done_at: null, position: 100 }),
      item({ id: 'b', done_at: '2024-02-01T00:00:00Z', position: 200 }),
      item({ id: 'c', done_at: null, position: 300 }),
    ];
    const { open, done } = splitDone(list);
    expect(open.map((i) => i.id)).toEqual(['a', 'c']);
    expect(done.map((i) => i.id)).toEqual(['b']);
  });
});

describe('nextPosition', () => {
  it('returns STEP for an empty bucket', () => {
    expect(nextPosition([], false)).toBe(POSITION_STEP);
  });

  it('returns max + STEP within the pin bucket', () => {
    const list = [
      item({ position: 100 }),
      item({ position: 300 }),
      item({ position: 500, pinned: true }),
    ];
    expect(nextPosition(list, false)).toBe(100 + POSITION_STEP * 2);
    expect(nextPosition(list, true)).toBe(500 + POSITION_STEP);
  });
});

describe('reorderPositions', () => {
  it('returns a single update when there is room', () => {
    const list = [
      item({ id: 'a', position: 100 }),
      item({ id: 'b', position: 200 }),
      item({ id: 'c', position: 300 }),
    ];
    const res = reorderPositions(list, 'c', 'a');
    expect(res.reindexed).toBe(false);
    expect(res.updates).toHaveLength(1);
    expect(res.updates[0].id).toBe('c');
    expect(res.updates[0].position).toBeGreaterThan(0);
    expect(res.updates[0].position).toBeLessThan(100);
  });

  it('reindexes the bucket when there is no gap', () => {
    const list = [
      item({ id: 'a', position: 100 }),
      item({ id: 'b', position: 101 }),
      item({ id: 'c', position: 102 }),
    ];
    // Trafiamy między a (100) i b (101) — miejsca brak → reindeks całości.
    const res = reorderPositions(list, 'c', 'b');
    expect(res.reindexed).toBe(true);
    expect(res.updates).toHaveLength(3);
    // Nowa kolejność: a, c, b — z zachowaniem tej kolejności w update'ach.
    expect(res.updates.map((u) => u.id)).toEqual(['a', 'c', 'b']);
  });

  it('moves to the end when toId is null', () => {
    const list = [
      item({ id: 'a', position: 100 }),
      item({ id: 'b', position: 200 }),
      item({ id: 'c', position: 300 }),
    ];
    const res = reorderPositions(list, 'a', null);
    expect(res.updates[0].id).toBe('a');
    expect(res.updates[0].position).toBeGreaterThan(300);
  });

  it('does not cross pinned buckets', () => {
    const list = [
      item({ id: 'a', pinned: true, position: 100 }),
      item({ id: 'b', pinned: false, position: 200 }),
    ];
    expect(reorderPositions(list, 'a', 'b').updates).toEqual([]);
    expect(reorderPositions(list, 'b', 'a').updates).toEqual([]);
  });

  it('is a no-op when fromId equals toId', () => {
    const list = [item({ id: 'a' })];
    expect(reorderPositions(list, 'a', 'a').updates).toEqual([]);
  });
});

describe('tiltDeg', () => {
  it('is deterministic for the same id', () => {
    expect(tiltDeg('abc')).toBe(tiltDeg('abc'));
  });

  it('stays within −0.4…0.4', () => {
    for (const id of ['a', 'b', 'c', 'xyz', 'long-uuid-1234', '']) {
      const d = tiltDeg(id);
      expect(d).toBeGreaterThanOrEqual(-0.4);
      expect(d).toBeLessThanOrEqual(0.4);
    }
  });

  it('varies across ids', () => {
    const set = new Set(['a', 'b', 'c', 'd'].map(tiltDeg));
    expect(set.size).toBeGreaterThan(1);
  });
});
