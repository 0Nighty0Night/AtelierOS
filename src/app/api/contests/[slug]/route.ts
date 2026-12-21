import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { canSubmitIn, canVoteIn } from '@/lib/contests';
import {
  accountOldEnough,
  contestBoard,
  entryCounts,
  loadContest,
  loadViewer,
  toDetail,
  topEntries,
  type ContestRow,
  type Viewer,
} from '@/lib/contests-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Dlaczego widz nie może teraz wysłać pracy / zagłosować — kod do pokazania
 * w UI zamiast samego wyszarzonego przycisku. null = może.
 */
export type SubmitBlock =
  | 'login' | 'phase' | 'already_entered' | 'account_too_new' | 'contest_full';
export type VoteBlock = 'login' | 'phase' | 'account_too_new' | 'entrants_only';

function submitBlock(
  row: ContestRow, viewer: Viewer, phaseOk: boolean, myEntryId: string | null, validCount: number
): SubmitBlock | null {
  if (!viewer.id) return 'login';
  if (!phaseOk) return 'phase';
  if (myEntryId) return 'already_entered';
  if (!accountOldEnough(viewer.joinedAt, row.entrant_min_account_days)) return 'account_too_new';
  if (row.max_entries !== null && validCount >= row.max_entries) return 'contest_full';
  return null;
}

function voteBlock(
  row: ContestRow, viewer: Viewer, phaseOk: boolean, myEntryValid: boolean
): VoteBlock | null {
  if (!viewer.id) return 'login';
  if (!phaseOk) return 'phase';
  if (!accountOldEnough(viewer.joinedAt, row.voter_min_account_days)) return 'account_too_new';
  if (row.voting_audience === 'entrants' && !myEntryValid) return 'entrants_only';
  return null;
}

/**
 * Szczegóły konkursu + podium + stan widza. Szkic zwraca 404 każdemu poza
 * adminem (podgląd przed publikacją).
 */
export async function GET(_req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const db = createServiceClient();
  const viewer = await loadViewer(db);

  const row = await loadContest(db, slug, viewer.isAdmin);
  if (!row) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  const [counts, mine] = await Promise.all([
    entryCounts(db, [row.id]),
    viewer.id
      ? db
          .from('contest_entries')
          .select('id, disqualified_at')
          .eq('contest_id', row.id)
          .eq('user_id', viewer.id)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const validCount = counts.get(row.id) ?? 0;
  const contest = toDetail(row, validCount, viewer.isAdmin);
  const myEntryId = (mine.data?.id as string | undefined) ?? null;
  const myEntryValid = !!myEntryId && !mine.data?.disqualified_at;

  const sBlock = submitBlock(row, viewer, canSubmitIn(contest.phase), myEntryId, validCount);
  const vBlock = voteBlock(row, viewer, canVoteIn(contest.phase), myEntryValid);

  // Gdzie jest moja praca: miejsce albo ile ocen brakuje do progu.
  let myStanding: { rank: number | null; votes_needed: number } | null = null;
  if (myEntryId && contest.scores_visible) {
    const st = (await contestBoard(db, row)).standings.get(myEntryId);
    if (st) myStanding = { rank: st.rank, votes_needed: st.votes_needed };
  }

  return NextResponse.json({
    contest,
    top3: await topEntries(db, row, viewer),
    viewer: {
      loggedIn: !!viewer.id,
      isAdmin: viewer.isAdmin,
      myEntryId,
      myEntryDisqualified: !!myEntryId && !myEntryValid,
      myStanding,
      canSubmit: sBlock === null,
      canVote: vBlock === null,
      canWithdraw: !!myEntryId && row.allow_withdraw && canSubmitIn(contest.phase),
      submitBlock: sBlock,
      voteBlock: vBlock,
    },
  });
}
