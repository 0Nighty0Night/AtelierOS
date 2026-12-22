import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { contestColumns, updateContestBodySchema } from '@/lib/contests';
import { CONTEST_COLUMNS, entryCounts, toAdmin, type ContestRow } from '@/lib/contests-server';
import { IMAGE_BODY_LIMIT, readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/**
 * Edycja konkursu i przełącznik widoczności:
 *  - `{status:'published'}` — publikacja (strona + baner na landingu),
 *  - `{status:'draft'}`     — z powrotem ukryty,
 *  - `{status:'closed'}`    — zakończenie przed czasem (ranking zamrożony),
 *  - `{resultsPublished:true|false}` — ogłoszenie / cofnięcie wyników
 *    (tryb ręczny: po końcu wyniki czekają na weryfikację admina),
 *  - dowolne pola kreatora (tytuł, daty, okładka, zasady…).
 */
export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const parsed = updateContestBodySchema.safeParse(await readJson(req, IMAGE_BODY_LIMIT));
  if (!parsed.success) {
    const datesBad = parsed.error.issues.some((i) => i.message === 'dates_order');
    return NextResponse.json(
      { error: datesBad ? 'Daty są w złej kolejności: start < koniec zgłoszeń ≤ koniec głosowania.' : INVALID_INPUT },
      { status: 400 }
    );
  }

  const db = createServiceClient();
  const { data, error } = await db
    .from('contests')
    .update(contestColumns(parsed.data))
    .eq('id', id)
    .select(CONTEST_COLUMNS)
    .maybeSingle();
  if (error?.code === '23505') {
    return NextResponse.json({ error: 'Konkurs o takim adresie już istnieje.' }, { status: 409 });
  }
  if (error?.code === '23514') {
    // np. constraint dat, gdy zmieniono tylko jedną z nich
    return NextResponse.json({ error: 'Daty są w złej kolejności: start < koniec zgłoszeń ≤ koniec głosowania.' }, { status: 400 });
  }
  if (error) {
    logServerError('api/admin/contests/[id]:PATCH', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  const row = data as unknown as ContestRow;
  await logAdminAction(
    gate.userId,
    parsed.data.status
      ? `contest_${parsed.data.status}`
      : parsed.data.resultsPublished !== undefined
        ? parsed.data.resultsPublished ? 'contest_results_publish' : 'contest_results_unpublish'
        : 'contest_update',
    { type: 'contest', id },
    { fields: Object.keys(parsed.data) }
  );
  const counts = await entryCounts(db, [id]);
  return NextResponse.json({ contest: toAdmin(row, counts.get(id) ?? 0) });
}

/** Usunięcie konkursu razem z pracami i głosami (kaskada). */
export async function DELETE(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const { error } = await createServiceClient().from('contests').delete().eq('id', id);
  if (error) {
    logServerError('api/admin/contests/[id]:DELETE', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  await logAdminAction(gate.userId, 'contest_delete', { type: 'contest', id });
  return NextResponse.json({ ok: true });
}
