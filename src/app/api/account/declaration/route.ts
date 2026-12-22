import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { bannedResponseIfBanned, readDeclaration, UNDERAGE_ERROR } from '@/lib/ban-check';
import { ageOn, AI_MIN_AGE, declarationState, MIN_AGE, parseBirthDate, TERMS_VERSION } from '@/lib/declaration';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const SCOPE = 'api/account/declaration';

const bodySchema = z
  .object({ acceptTerms: z.literal(true), birthDate: z.string().max(10).optional() })
  .strict();

async function currentUser() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

/** The date itself is never sent back, only what the UI needs to decide, plus unread moderation decisions. */
export async function GET() {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });

  const admin = createServiceClient();
  const [{ row, error }, notices] = await Promise.all([
    readDeclaration(admin, user.id),
    admin
      .from('moderation_decisions')
      .select('id, action, ground, reason, excerpt, created_at')
      .eq('user_id', user.id)
      .is('seen_at', null)
      .order('created_at', { ascending: false })
      .limit(5),
  ]);
  if (notices.error) logServerError(`${SCOPE}:notices`, notices.error);
  if (error) {
    logServerError(`${SCOPE}:GET`, error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  return NextResponse.json({ ...declarationState(row), notices: notices.data ?? [] });
}

/**
 * Self-declared birth date and acceptance of the terms, for every way of
 * signing in. Once accepted, the date cannot be changed here. Below 16 only
 * the refusal is stored, not the date.
 */
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });

  const admin = createServiceClient();
  const banned = await bannedResponseIfBanned(admin, user.id);
  if (banned) return banned;

  const limit = checkRateLimit('declaration', user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const { row, error: readError } = await readDeclaration(admin, user.id);
  if (readError) {
    logServerError(`${SCOPE}:POST`, readError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  const current = declarationState(row);
  if (current.status === 'refused') return NextResponse.json({ error: UNDERAGE_ERROR }, { status: 403 });
  if (current.status === 'ok') return NextResponse.json(current);

  const birthDate = row?.birth_date ?? parseBirthDate(parsed.data.birthDate);
  if (!birthDate) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const now = new Date().toISOString();
  const tooYoung = ageOn(birthDate) < MIN_AGE;
  const { error } = await admin.from('account_declarations').upsert({
    user_id: user.id,
    birth_date: tooYoung ? null : birthDate,
    terms_version: tooYoung ? null : TERMS_VERSION,
    accepted_at: tooYoung ? null : now,
    refused_at: tooYoung ? now : null,
  });
  if (error) {
    logServerError(`${SCOPE}:POST`, error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (tooYoung) return NextResponse.json({ error: UNDERAGE_ERROR }, { status: 403 });

  // Under 18 there is no AI mentor: move the account and drop saved AI keys.
  if (ageOn(birthDate) < AI_MIN_AGE) {
    const { error: modeError } = await admin
      .from('profiles')
      .update({ workspace_mode: 'community', gemini_api_key_encrypted: null, groq_api_key_encrypted: null })
      .eq('id', user.id)
      .eq('workspace_mode', 'mentor');
    if (modeError) logServerError(`${SCOPE}:mode`, modeError);
  }

  return NextResponse.json({ status: 'ok', adult: ageOn(birthDate) >= AI_MIN_AGE });
}
