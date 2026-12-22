import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { rateCommunityWorkBodySchema, uuidSchema } from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { requireUser } from '@/lib/community-works-server';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/** Komunikaty z triggera `enforce_rating_cap` (0036) → statusy HTTP. */
const TRIGGER_ERRORS: Record<string, [number, string]> = {
  own_work: [403, 'Nie oceniasz własnej pracy.'],
  work_closed: [409, 'Ta praca nie przyjmuje już ocen.'],
  work_not_found: [404, 'Nie znaleziono.'],
};

/**
 * Ocena pracy (plan §14.3). Limit 25, „nie własna” i „otwarta” egzekwuje
 * trigger z blokadą wiersza — tu tylko tłumaczymy jego odmowę.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error: authError } = await requireUser();
  if (!user) return authError;
  const { id } = await ctx.params;

  const admin = createServiceClient();
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  const limit = checkRateLimit('communityRate', user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = rateCommunityWorkBodySchema.safeParse(await readJson(req));
  if (!uuidSchema.safeParse(id).success || !parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }
  const { strengths, toConsider, ...scores } = parsed.data;

  const { error } = await admin.from('community_ratings').insert({
    work_id: id,
    rater_id: user.id,
    ...scores,
    strengths,
    to_consider: toConsider,
  });

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json({ error: 'Ta praca ma już twoją ocenę.' }, { status: 409 });
    }
    if (error.code === '23503') {
      return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });
    }
    const known = TRIGGER_ERRORS[error.message];
    if (known) return NextResponse.json({ error: known[1], code: error.message }, { status: known[0] });
    logServerError('api/community/works/[id]/rate:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
