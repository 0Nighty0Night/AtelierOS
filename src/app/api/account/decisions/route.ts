import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const bodySchema = z.object({ id: z.string().uuid() }).strict();

/** Marks the user's own moderation decision as read. Works for banned accounts too. */
export async function POST(req: Request) {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });

  const limit = checkRateLimit('likes', data.user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const { data: row, error } = await createServiceClient()
    .from('moderation_decisions')
    .update({ seen_at: new Date().toISOString() })
    .eq('id', parsed.data.id)
    .eq('user_id', data.user.id)
    .select('id')
    .maybeSingle();
  if (error) {
    logServerError('api/account/decisions:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (!row) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });
  return NextResponse.json({ ok: true });
}
