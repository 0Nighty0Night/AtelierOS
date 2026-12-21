import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { moderateEntryBodySchema } from '@/lib/contests';

export const runtime = 'nodejs';

/**
 * Moderacja pojedynczej pracy:
 *  - `{disqualified:true, reason}` — dyskwalifikacja (praca znika z galerii i
 *    rankingu, autor widzi powód; głosów na nią nie da się już oddać),
 *  - `{disqualified:false}` — przywrócenie,
 *  - `{award:'Wybór jury'}` — wyróżnienie (pusty tekst = zdjęcie wyróżnienia).
 */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const parsed = moderateEntryBodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  const { disqualified, reason, award } = parsed.data;

  const patch: Record<string, unknown> = {};
  if (disqualified === true) {
    patch.disqualified_at = new Date().toISOString();
    patch.disqualified_reason = reason ?? '';
    patch.disqualified_by = gate.userId;
  } else if (disqualified === false) {
    patch.disqualified_at = null;
    patch.disqualified_reason = '';
    patch.disqualified_by = null;
  }
  if (award !== undefined) patch.award = award;

  const { data, error } = await createServiceClient()
    .from('contest_entries')
    .update(patch)
    .eq('id', id)
    .select('id, contest_id, user_id')
    .maybeSingle();
  if (error) {
    logServerError('api/admin/contests/entries/[id]:PATCH', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  const action =
    disqualified === true ? 'contest_entry_disqualify'
    : disqualified === false ? 'contest_entry_restore'
    : 'contest_entry_award';
  await logAdminAction(gate.userId, action, { type: 'contest_entry', id }, {
    contest_id: data.contest_id,
    author_id: data.user_id,
    ...(reason ? { reason } : {}),
    ...(award !== undefined ? { award } : {}),
  });
  return NextResponse.json({ ok: true });
}
