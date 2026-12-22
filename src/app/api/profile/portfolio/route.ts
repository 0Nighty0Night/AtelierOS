import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase/server';
import { accountBlockResponse } from '@/lib/ban-check';
import { logServerError } from '@/lib/api-errors';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/** GET/POST — czy moje portfolio jest publiczne (domyślnie nie). */
async function me() {
  const { data } = await (await createServerSupabaseClient()).auth.getUser();
  return data.user;
}

export async function GET() {
  const user = await me();
  if (!user) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  const { data } = await createServiceClient()
    .from('profiles')
    .select('portfolio_public')
    .eq('id', user.id)
    .maybeSingle();
  return NextResponse.json({ enabled: !!data?.portfolio_public, id: user.id });
}

export async function POST(req: Request) {
  const user = await me();
  if (!user) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  const parsed = z.object({ enabled: z.boolean() }).safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: 'Nieprawidłowe dane.' }, { status: 400 });

  const db = createServiceClient();
  const banned = await accountBlockResponse(db, user.id);
  if (banned) return banned;

  const { error } = await db
    .from('profiles')
    .update({ portfolio_public: parsed.data.enabled })
    .eq('id', user.id);
  if (error) {
    logServerError('api/profile/portfolio:POST', error);
    return NextResponse.json({ error: 'Nie udało się zapisać.' }, { status: 500 });
  }
  return NextResponse.json({ enabled: parsed.data.enabled });
}
