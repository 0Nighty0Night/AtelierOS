import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { communityWorkStatusBodySchema, uuidSchema } from '@/lib/schemas';
import { bannedResponseIfBanned } from '@/lib/ban-check';
import { requireUser } from '@/lib/community-works-server';

export const runtime = 'nodejs';

/** Autor albo admin otwiera / zamyka pracę na oceny (plan §16.2). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error: authError } = await requireUser();
  if (!user) return authError;
  const { id } = await ctx.params;

  const admin = createServiceClient();
  const banned = await bannedResponseIfBanned(admin, user.id);
  if (banned) return banned;

  const parsed = communityWorkStatusBodySchema.safeParse(await req.json().catch(() => null));
  if (!uuidSchema.safeParse(id).success || !parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }

  const [{ data: work }, { data: me }] = await Promise.all([
    admin.from('community_works').select('user_id').eq('id', id).maybeSingle(),
    admin.from('profiles').select('is_admin').eq('id', user.id).maybeSingle(),
  ]);
  if (!work) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });
  if (work.user_id !== user.id && !me?.is_admin) {
    return NextResponse.json({ error: 'Brak uprawnień.' }, { status: 403 });
  }

  const { error } = await admin
    .from('community_works')
    .update({ status: parsed.data.status })
    .eq('id', id);
  if (error?.message === 'work_full') {
    return NextResponse.json({ error: 'Praca zebrała już komplet 25 ocen.' }, { status: 409 });
  }
  if (error) {
    logServerError('api/community/works/[id]/status:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  return NextResponse.json({ status: parsed.data.status });
}
