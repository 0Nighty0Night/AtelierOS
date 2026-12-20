import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, logServerError } from '@/lib/api-errors';
import { scoresVisible } from '@/lib/contests';
import {
  CONTEST_COLUMNS,
  entryCounts,
  optionalUserId,
  toSummary,
  topEntries,
  type ContestRow,
} from '@/lib/contests-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Publiczna lista konkursów (także dla gości). Szkice nigdy tu nie trafiają.
 *
 *  - bez parametrów → `{ contests }`: trwające i nadchodzące najpierw, potem
 *    archiwum; zakończone mają `winners` (top 3).
 *  - `?featured=1` → `{ contest, top3 }` dla banera na landingu: jeden
 *    konkurs z `show_on_landing`, który jeszcze trwa (albo null).
 */
export async function GET(req: Request) {
  const featured = new URL(req.url).searchParams.get('featured') === '1';
  const db = createServiceClient();
  const viewerId = await optionalUserId();

  const { data, error } = await db
    .from('contests')
    .select(CONTEST_COLUMNS)
    .neq('status', 'draft')
    .order('starts_at', { ascending: false })
    .limit(30);
  if (error) {
    logServerError('api/contests:GET', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  const rows = (data ?? []) as unknown as ContestRow[];

  if (featured) {
    const order = { open: 0, voting: 1, upcoming: 2 } as Record<string, number>;
    const pick = rows
      .filter((r) => r.show_on_landing)
      .map((r) => ({ r, s: toSummary(r, 0) }))
      .filter(({ s }) => s.phase in order)
      .sort((a, b) => order[a.s.phase] - order[b.s.phase])[0];
    if (!pick) return NextResponse.json({ contest: null, top3: [] });
    const counts = await entryCounts(db, [pick.r.id]);
    const show = scoresVisible(pick.r, pick.s.phase);
    return NextResponse.json({
      contest: toSummary(pick.r, counts.get(pick.r.id) ?? 0),
      top3: await topEntries(db, pick.r.id, viewerId, show),
    });
  }

  const counts = await entryCounts(db, rows.map((r) => r.id));
  const rank = { open: 0, voting: 1, upcoming: 2, finished: 3 } as Record<string, number>;
  const contests = await Promise.all(
    rows.map(async (r) => {
      const s = toSummary(r, counts.get(r.id) ?? 0);
      const winners = s.phase === 'finished' ? await topEntries(db, r.id, viewerId, true) : [];
      return { ...s, winners };
    })
  );
  contests.sort((a, b) => (rank[a.phase] ?? 9) - (rank[b.phase] ?? 9));
  return NextResponse.json({ contests });
}
