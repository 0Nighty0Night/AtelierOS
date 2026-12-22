import { NextResponse } from 'next/server';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { accountBlockResponse } from '@/lib/ban-check';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { pushSubscriptionSchema } from '@/lib/push';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

async function authed() {
  const supabase = await createServerSupabaseClient();
  const { data } = await supabase.auth.getUser();
  return data.user;
}

/** Zapis subskrypcji push (#39). Kolejność: auth → ban → limit → zod. */
export async function POST(req: Request) {
  const user = await authed();
  if (!user) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  const admin = createServiceClient();
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;
  const limit = checkRateLimit('workNotes', user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = pushSubscriptionSchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  const { endpoint, keys } = parsed.data;

  // Endpoint jest unikalny: ta sama przeglądarka po zmianie konta przechodzi na nowego użytkownika.
  const { error } = await admin
    .from('push_subscriptions')
    .upsert({ user_id: user.id, endpoint, p256dh: keys.p256dh, auth: keys.auth }, { onConflict: 'endpoint' });
  if (error) {
    logServerError('api/push/subscribe:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await authed();
  if (!user) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  const body = (await readJson(req)) as { endpoint?: unknown } | null;
  if (typeof body?.endpoint !== 'string') return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  const { error } = await createServiceClient()
    .from('push_subscriptions')
    .delete()
    .eq('user_id', user.id)
    .eq('endpoint', body.endpoint);
  if (error) {
    logServerError('api/push/subscribe:DELETE', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
