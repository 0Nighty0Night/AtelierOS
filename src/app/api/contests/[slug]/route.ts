import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { canSubmitIn, canVoteIn } from '@/lib/contests';
import {
  entryCounts,
  isAdminUser,
  loadContest,
  optionalUserId,
  toDetail,
  topEntries,
} from '@/lib/contests-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Szczegóły konkursu + podium + stan widza. Szkic zwraca 404 każdemu poza
 * adminem (podgląd przed publikacją).
 */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const db = createServiceClient();
  const viewerId = await optionalUserId();
  const isAdmin = await isAdminUser(db, viewerId);

  const row = await loadContest(db, slug, isAdmin);
  if (!row) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  const [counts, mine] = await Promise.all([
    entryCounts(db, [row.id]),
    viewerId
      ? db
          .from('contest_entries')
          .select('id')
          .eq('contest_id', row.id)
          .eq('user_id', viewerId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const contest = toDetail(row, counts.get(row.id) ?? 0, isAdmin);
  const myEntryId = (mine.data?.id as string | undefined) ?? null;

  return NextResponse.json({
    contest,
    top3: await topEntries(db, row.id, viewerId, contest.scores_visible),
    viewer: {
      loggedIn: !!viewerId,
      isAdmin,
      myEntryId,
      canSubmit: !!viewerId && !myEntryId && canSubmitIn(contest.phase),
      canVote: !!viewerId && canVoteIn(contest.phase),
    },
  });
}
