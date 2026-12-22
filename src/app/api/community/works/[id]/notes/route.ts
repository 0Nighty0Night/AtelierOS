import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { uuidSchema } from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { loadAuthors, requireUser } from '@/lib/community-works-server';
import { noteBodySchema } from '@/lib/work-notes';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const COLUMNS = 'id, user_id, parent_id, body, anchor_x, anchor_y, created_at';

/** Adnotacje do pracy (#13) — odczyt. */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error: authError } = await requireUser();
  if (!user) return authError;
  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const admin = createServiceClient();
  const { data, error } = await admin
    .from('work_notes')
    .select(COLUMNS)
    .eq('work_id', id)
    .order('created_at', { ascending: true })
    .limit(300);
  if (error) {
    logServerError('api/community/works/[id]/notes:GET', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  const rows = data ?? [];
  const authors = await loadAuthors(admin, [...new Set(rows.map((r) => r.user_id as string))]);
  const notes = rows.flatMap((r) => {
    const author = authors.get(r.user_id as string);
    return author ? [{ ...r, anchor_x: r.anchor_x == null ? null : Number(r.anchor_x), anchor_y: r.anchor_y == null ? null : Number(r.anchor_y), author }] : [];
  });
  return NextResponse.json({ notes });
}

/** Dodanie adnotacji lub odpowiedzi. Kolejność: auth → ban → limit → zod. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error: authError } = await requireUser();
  if (!user) return authError;
  const { id } = await ctx.params;

  const admin = createServiceClient();
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  const limit = checkRateLimit('workNotes', user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = noteBodySchema.safeParse(await readJson(req));
  if (!uuidSchema.safeParse(id).success || !parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }
  const { body, parentId, anchorX, anchorY } = parsed.data;

  if (parentId) {
    const { data: parent } = await admin.from('work_notes').select('id, parent_id').eq('id', parentId).eq('work_id', id).maybeSingle();
    // Wątek ma jeden poziom: odpowiedź na odpowiedź nie istnieje.
    if (!parent || parent.parent_id) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }

  const { error } = await admin.from('work_notes').insert({
    work_id: id,
    user_id: user.id,
    parent_id: parentId ?? null,
    body,
    anchor_x: anchorX ?? null,
    anchor_y: anchorY ?? null,
  });
  if (error) {
    if (error.code === '23503') return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });
    logServerError('api/community/works/[id]/notes:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
