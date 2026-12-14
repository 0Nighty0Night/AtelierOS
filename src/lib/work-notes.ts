import { z } from 'zod';

/** Adnotacje na marginesie (#13): walidacja i składanie wątków. */
export const NOTE_BODY_MAX = 500;

export const noteBodySchema = z
  .object({
    body: z.string().trim().min(1).max(NOTE_BODY_MAX),
    parentId: z.string().uuid().nullish(),
    anchorX: z.number().min(0).max(100).nullish(),
    anchorY: z.number().min(0).max(100).nullish(),
  })
  .refine((v) => (v.anchorX == null) === (v.anchorY == null), { message: 'anchor' })
  .refine((v) => !v.parentId || v.anchorX == null, { message: 'reply-anchor' });

export interface WorkNote {
  id: string;
  user_id: string;
  parent_id: string | null;
  body: string;
  anchor_x: number | null;
  anchor_y: number | null;
  created_at: string;
  author: { id: string; display_name: string | null; avatar_url: string | null };
}

export interface NoteThread {
  note: WorkNote;
  replies: WorkNote[];
}

/** Odpowiedzi pod notatkami głównymi, po czasie; sieroty (rodzic usunięty) odpadają. */
export function threadNotes(notes: WorkNote[]): NoteThread[] {
  const sorted = [...notes].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const roots = sorted.filter((n) => !n.parent_id);
  return roots.map((note) => ({ note, replies: sorted.filter((n) => n.parent_id === note.id) }));
}
