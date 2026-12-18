import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';

export const runtime = 'nodejs';

/** Najnowsze posty i komentarze do przeglądu (bez `image_data` — ciężkie). */
export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  try {
    const db = createServiceClient();
    const [posts, comments] = await Promise.all([
      db
        .from(POSTS_TABLE)
        .select('id, user_id, caption, created_at, curated_at')
        .order('created_at', { ascending: false })
        .limit(30),
      db
        .from('post_comments')
        .select('id, post_id, user_id, content, created_at')
        .order('created_at', { ascending: false })
        .limit(30),
    ]);
    const ids = new Set<string>();
    for (const r of [...(posts.data ?? []), ...(comments.data ?? [])]) {
      ids.add(r.user_id as string);
    }
    const names = new Map<string, string>();
    if (ids.size) {
      const p = await db.from('profiles').select('id, display_name').in('id', [...ids]);
      for (const r of p.data ?? []) names.set(r.id as string, (r.display_name as string) ?? '');
    }
    const withName = <T extends { user_id: string }>(r: T) => ({
      ...r,
      author: names.get(r.user_id) ?? null,
    });
    return NextResponse.json({
      posts: (posts.data ?? []).map(withName),
      comments: (comments.data ?? []).map(withName),
    });
  } catch (e) {
    logServerError('api/admin/content:GET', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
