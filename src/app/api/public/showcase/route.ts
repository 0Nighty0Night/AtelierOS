import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';

export const runtime = 'nodejs';

/**
 * Publiczna wystawa: wyłącznie prace WYBRANE przez admina (`curated_at`),
 * bez zbanowanych autorów. Bez `image_data` — obrazy idą osobną trasą.
 */
export async function GET() {
  try {
    const db = createServiceClient();
    const { data, error } = await db
      .from(POSTS_TABLE)
      .select('id, user_id, caption, created_at')
      .not('curated_at', 'is', null)
      .order('curated_at', { ascending: false })
      .limit(24);
    if (error) throw error;

    const ids = [...new Set((data ?? []).map((p) => p.user_id as string))];
    const authors = new Map<string, string | null>();
    const banned = new Set<string>();
    if (ids.length) {
      const p = await db.from('profiles').select('id, display_name, is_banned').in('id', ids);
      for (const r of p.data ?? []) {
        authors.set(r.id as string, (r.display_name as string | null) ?? null);
        if (r.is_banned) banned.add(r.id as string);
      }
    }
    const items = (data ?? [])
      .filter((p) => !banned.has(p.user_id as string))
      .map((p) => ({
        id: p.id as string,
        caption: ((p.caption as string | null) ?? '').slice(0, 280),
        author: authors.get(p.user_id as string) ?? null,
      }));
    return NextResponse.json(
      { items },
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600' } }
    );
  } catch (e) {
    logServerError('api/public/showcase:GET', e);
    return NextResponse.json({ items: [] });
  }
}
