import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { moderateEntryBodySchema } from '@/lib/contests';
import { REASON_REQUIRED, recordDecision } from '@/lib/moderation';
import { readJson } from '@/lib/read-json';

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

  const parsed = moderateEntryBodySchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  const { disqualified, reason, award } = parsed.data;

  if (disqualified === true && (reason ?? '').length < 3) {
    return NextResponse.json({ error: REASON_REQUIRED }, { status: 400 });
  }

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

  const admin = createServiceClient();
  const { data, error } = await admin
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
  if (disqualified === true) {
    await recordDecision(admin, {
      userId: data.user_id,
      adminId: gate.userId,
      action: 'contest_disqualified',
      ground: 'terms',
      reason: reason as string,
    });
  }
  return NextResponse.json({ ok: true });
}
