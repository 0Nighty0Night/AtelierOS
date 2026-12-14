import { describe, expect, it } from 'vitest';
import { noteBodySchema, threadNotes, type WorkNote } from './work-notes';

const id = '11111111-1111-4111-8111-111111111111';
const n = (over: Partial<WorkNote>): WorkNote => ({
  id: 'x', user_id: 'u', parent_id: null, body: 'b', anchor_x: null, anchor_y: null,
  created_at: '2026-12-01T00:00:00Z', author: { id: 'u', display_name: null, avatar_url: null }, ...over,
});

describe('noteBodySchema', () => {
  it('kotwica musi mieć obie współrzędne w 0–100', () => {
    expect(noteBodySchema.safeParse({ body: 'ok', anchorX: 10, anchorY: 90 }).success).toBe(true);
    expect(noteBodySchema.safeParse({ body: 'ok', anchorX: 10 }).success).toBe(false);
    expect(noteBodySchema.safeParse({ body: 'ok', anchorX: 101, anchorY: 5 }).success).toBe(false);
  });
  it('odpowiedź nie ma kotwicy; pusta treść odpada', () => {
    expect(noteBodySchema.safeParse({ body: 'ok', parentId: id, anchorX: 1, anchorY: 1 }).success).toBe(false);
    expect(noteBodySchema.safeParse({ body: '   ' }).success).toBe(false);
  });
});

describe('threadNotes', () => {
  it('układa odpowiedzi pod notatką i gubi sieroty', () => {
    const t = threadNotes([
      n({ id: 'b', parent_id: 'a', created_at: '2026-12-01T02:00:00Z' }),
      n({ id: 'a' }),
      n({ id: 'o', parent_id: 'gone' }),
    ]);
    expect(t.map((x) => [x.note.id, x.replies.map((r) => r.id)])).toEqual([['a', ['b']]]);
  });
});
