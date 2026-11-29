import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const url = new URL(req.url);
  const userIdParam = url.searchParams.get('user_id');
  const mineParam = url.searchParams.get('mine');
  const limit = Math.min(100, Number(url.searchParams.get('limit') ?? '60'));

  const admin = createServiceClient();

  let query = admin
    .from('posts')
    .select(
      'id, user_id, caption, image_data, skills_before, skills_after, mentor_header, mentor_scores, created_at'
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  if (mineParam === '1') query = query.eq('user_id', user.id);
  else if (userIdParam) query = query.eq('user_id', userIdParam);

  const { data: posts, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const ids = Array.from(new Set((posts ?? []).map((p) => p.user_id)));
  const authorsById: Record<
    string,
    { display_name: string | null; avatar_url: string | null }
  > = {};

  if (ids.length > 0) {
    const { data: profiles } = await admin
      .from('profiles')
      .select('id, display_name, avatar_url, email')
      .in('id', ids);

    for (const p of profiles ?? []) {
      const emailPrefix =
        p.email && typeof p.email === 'string'
          ? String(p.email).split('@')[0]
          : null;
      authorsById[p.id] = {
        display_name: (p.display_name as string | null) ?? emailPrefix,
        avatar_url: (p.avatar_url as string | null) ?? null,
      };
    }
  }

  const enriched = (posts ?? []).map((p) => ({
    ...p,
    author: {
      id: p.user_id,
      display_name: authorsById[p.user_id]?.display_name ?? null,
      avatar_url: authorsById[p.user_id]?.avatar_url ?? null,
    },
  }));

  return NextResponse.json({ posts: enriched });
}
