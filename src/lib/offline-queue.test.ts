import { describe, expect, it } from 'vitest';
import { enqueue, flushQueue, readQueue } from './offline-queue';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

describe('offline-queue', () => {
  it('kolejkuje i odczytuje; zepsany JSON = pusta kolejka', () => {
    const s = mem();
    expect(enqueue(s, { a: 1 })).toBe(1);
    expect(enqueue(s, { a: 2 })).toBe(2);
    expect(readQueue(s).map((q) => q.payload)).toEqual([{ a: 1 }, { a: 2 }]);
    s.setItem('atelier-os:offline-queue', '{nope');
    expect(readQueue(s)).toEqual([]);
  });
  it('flush wysyła po kolei i na błędzie zostawia resztę', async () => {
    const s = mem();
    enqueue(s, { n: 1 });
    enqueue(s, { n: 2 });
    enqueue(s, { n: 3 });
    const seen: unknown[] = [];
    const sent = await flushQueue(s, async (p) => {
      if (p.n === 2) throw new Error('fail');
      seen.push(p.n);
    });
    expect(sent).toBe(1);
    expect(seen).toEqual([1]);
    expect(readQueue(s).map((q) => q.payload.n)).toEqual([2, 3]);
  });
});
