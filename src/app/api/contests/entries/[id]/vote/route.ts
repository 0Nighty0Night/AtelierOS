import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { uuidSchema } from '@/lib/schemas';
import { voteBodySchema } from '@/lib/contests';
import { optionalUserId } from '@/lib/contests-server';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/** Trigger `enforce_contest_vote` (0046) → statusy HTTP. */
const TRIGGER_ERRORS: Record<string, [number, string]> = {
  own_entry: [403, 'Nie oceniasz własnej pracy.'],
  voting_closed: [409, 'Głosowanie w tym konkursie jest zamknięte.'],
  entry_not_found: [404, 'Nie znaleziono.'],
  banned: [403, 'Konto jest zbanowane.'],
  entry_disqualified: [409, 'Ta praca została zdyskwalifikowana.'],
  vote_locked: [409, 'W tym konkursie oddanego głosu nie można zmienić.'],
  account_too_new: [403, 'Twoje konto jest za młode, by głosować w tym konkursie.'],
  entrants_only: [403, 'W tym konkursie głosują tylko uczestnicy z własną pracą.'],
};

function triggerError(error: { code?: string; message: string }, where: string) {
  if (error.code === '23503') return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });
  const known = TRIGGER_ERRORS[error.message];
  if (known) return NextResponse.json({ error: known[1], code: error.message }, { status: known[0] });
  logServerError(where, error);
  return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
}

async function gate(ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) {
    return { fail: NextResponse.json({ error: INVALID_INPUT }, { status: 400 }) };
  }
  const userId = await optionalUserId();
  if (!userId) return { fail: NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 }) };
  const db = createServiceClient();
  const banned = await accountBlockResponse(db, userId);
  if (banned) return { fail: banned };
  const limit = checkRateLimit('contestVotes', userId);
  if (!limit.ok) return { fail: rateLimitResponse(limit) };
  return { id, userId, db };
}

/**
 * Głos 1–5 gwiazdek. Ponowne wysłanie zmienia ocenę (do końca głosowania),
 * chyba że konkurs blokuje zmianę głosu (`allow_vote_change`) — pilnuje trigger.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await gate(ctx);
  if ('fail' in g) return g.fail;
  const parsed = voteBodySchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const { error } = await g.db
    .from('contest_votes')
    .upsert(
      { entry_id: g.id, voter_id: g.userId, stars: parsed.data.stars },
      { onConflict: 'entry_id,voter_id' }
    );
  if (error) return triggerError(error, 'api/contests/entries/[id]/vote:POST');
  return NextResponse.json({ ok: true, stars: parsed.data.stars });
}

/** Cofnięcie głosu — tylko w trakcie głosowania, żeby nie ruszać wyników po końcu. */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const g = await gate(ctx);
  if ('fail' in g) return g.fail;
  const { data: entry } = await g.db
    .from('contest_entries')
    .select('contests(status, starts_at, voting_end_at, allow_vote_change)')
    .eq('id', g.id)
    .maybeSingle();
  const c = entry?.contests as unknown as
    | { status: string; starts_at: string; voting_end_at: string; allow_vote_change: boolean }
    | undefined;
  if (!c) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });
  if (!c.allow_vote_change) {
    return NextResponse.json({ error: TRIGGER_ERRORS.vote_locked[1], code: 'vote_locked' }, { status: 409 });
  }
  const now = Date.now();
  if (c.status !== 'published' || now < Date.parse(c.starts_at) || now >= Date.parse(c.voting_end_at)) {
    return NextResponse.json({ error: TRIGGER_ERRORS.voting_closed[1], code: 'voting_closed' }, { status: 409 });
  }
  const { error } = await g.db
    .from('contest_votes')
    .delete()
    .eq('entry_id', g.id)
    .eq('voter_id', g.userId);
  if (error) return triggerError(error, 'api/contests/entries/[id]/vote:DELETE');
  return NextResponse.json({ ok: true });
}
