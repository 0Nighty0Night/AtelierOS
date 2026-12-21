import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { uuidSchema } from '@/lib/schemas';
import { canSubmitIn, contestPhase, type ContestStatus } from '@/lib/contests';
import { isAdminUser, optionalUserId } from '@/lib/contests-server';
import { logAdminAction } from '@/lib/admin-server';

export const runtime = 'nodejs';

/**
 * Wycofanie pracy. Autor może ją usunąć, dopóki zgłoszenia są otwarte
 * i konkurs na to pozwala (`allow_withdraw`), a potem wrzucić inną. Admin usuwa dowolną pracę w każdej chwili (moderacja).
 */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }
  const userId = await optionalUserId();
  if (!userId) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });

  const db = createServiceClient();
  const { data: entry } = await db
    .from('contest_entries')
    .select('id, user_id, contest_id, contests(status, starts_at, submissions_end_at, voting_end_at, allow_withdraw)')
    .eq('id', id)
    .maybeSingle();
  if (!entry) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  const isAdmin = await isAdminUser(db, userId);
  const c = entry.contests as unknown as {
    status: ContestStatus;
    starts_at: string;
    submissions_end_at: string;
    voting_end_at: string;
    allow_withdraw: boolean;
  };
  const own = entry.user_id === userId;
  if (!isAdmin && !(own && c.allow_withdraw && canSubmitIn(contestPhase(c)))) {
    const error = !own
      ? 'Brak uprawnień.'
      : !c.allow_withdraw
        ? 'W tym konkursie zgłoszonej pracy nie można wycofać.'
        : 'Zgłoszenia są już zamknięte — pracy nie można wycofać.';
    return NextResponse.json({ error }, { status: 403 });
  }

  const { error } = await db.from('contest_entries').delete().eq('id', id);
  if (error) {
    logServerError('api/contests/entries/[id]:DELETE', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (isAdmin && !own) {
    await logAdminAction(userId, 'contest_entry_delete', { type: 'contest_entry', id }, {
      contest_id: entry.contest_id,
      author_id: entry.user_id,
    });
  }
  return NextResponse.json({ ok: true });
}
