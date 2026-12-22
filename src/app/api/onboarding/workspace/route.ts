import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { accountBlockResponse } from '@/lib/ban-check';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const bodySchema = z.object({ mode: z.enum(['mentor', 'community']) });

/**
 * Jednorazowy wybór atelier (plan §11.2). Ustawia `workspace_mode` tylko
 * wtedy, gdy jest jeszcze NULL — zmiana później idzie przez support (v2.0).
 * Wybór Community czyści klucze AI zapisane przy rejestracji.
 */
export async function POST(req: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const admin = createServiceClient();
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  const limit = checkRateLimit('aiKeys', user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }
  const { mode } = parsed.data;
  if (mode === 'mentor') {
    const minor = await accountBlockResponse(admin, user.id, { adultsOnly: true });
    if (minor) return minor;
  }

  const patch: Record<string, unknown> = { workspace_mode: mode };
  if (mode === 'community') {
    patch.gemini_api_key_encrypted = null;
    patch.groq_api_key_encrypted = null;
  }

  const existing = await admin
    .from('profiles')
    .select('workspace_mode')
    .eq('id', user.id)
    .maybeSingle();
  if (existing.error) {
    logServerError('api/onboarding/workspace:POST', existing.error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (existing.data?.workspace_mode) {
    return NextResponse.json({ error: 'Atelier jest już wybrane.' }, { status: 409 });
  }

  // Profil tworzy klient przy pierwszym wejściu — może go jeszcze nie być.
  const { error } = existing.data
    ? await admin.from('profiles').update(patch).eq('id', user.id).is('workspace_mode', null)
    : await admin.from('profiles').insert({ id: user.id, ...patch });

  if (error) {
    logServerError('api/onboarding/workspace:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  return NextResponse.json({ mode });
}
