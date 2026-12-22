import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { logAdminAction, requireAdmin } from '@/lib/admin-server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { contestColumns, createContestBodySchema, slugify } from '@/lib/contests';
import { CONTEST_COLUMNS, entryCounts, toAdmin, type ContestRow } from '@/lib/contests-server';
import { IMAGE_BODY_LIMIT, readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/** Wszystkie konkursy, łącznie ze szkicami — dla zakładki „Konkursy” w panelu. */
export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

  const db = createServiceClient();
  const { data, error } = await db
    .from('contests')
    .select(CONTEST_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) {
    // brak tabeli → panel pokaże podpowiedź o migracji (jak ogłoszenia)
    return NextResponse.json({ contests: [], missing: true });
  }
  const rows = (data ?? []) as unknown as ContestRow[];
  const counts = await entryCounts(db, rows.map((r) => r.id));
  return NextResponse.json({ contests: rows.map((r) => toAdmin(r, counts.get(r.id) ?? 0)), missing: false });
}

/** Kreator: nowy konkurs jako szkic. Slug z tytułu, gdy go nie podano. */
export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

  const parsed = createContestBodySchema.safeParse(await readJson(req, IMAGE_BODY_LIMIT));
  if (!parsed.success) {
    const datesBad = parsed.error.issues.some((i) => i.message === 'dates_order');
    return NextResponse.json(
      { error: datesBad ? 'Daty są w złej kolejności: start < koniec zgłoszeń ≤ koniec głosowania.' : INVALID_INPUT },
      { status: 400 }
    );
  }
  const slug = parsed.data.slug ?? slugify(parsed.data.title);
  if (!slug) return NextResponse.json({ error: 'Podaj adres (slug) konkursu.' }, { status: 400 });

  const { data, error } = await createServiceClient()
    .from('contests')
    .insert({
      ...contestColumns(parsed.data),
      slug,
      status: 'draft',
      created_by: gate.userId,
    })
    .select('id, slug')
    .single();
  if (error?.code === '23505') {
    return NextResponse.json({ error: 'Konkurs o takim adresie już istnieje.' }, { status: 409 });
  }
  if (error || !data) {
    logServerError('api/admin/contests:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  await logAdminAction(gate.userId, 'contest_create', { type: 'contest', id: data.id }, { slug });
  return NextResponse.json({ id: data.id, slug: data.slug });
}
