import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, isUuid } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';
import { safeHandle, safeWebsite } from '@/lib/portfolio-public';

export const runtime = 'nodejs';

/** Publiczne portfolio: tylko za zgodą właściciela, bez zbanowanych. 404 gdy wyłączone. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!isUuid(id)) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  try {
    const db = createServiceClient();
    const { data: p } = await db
      .from('profiles')
      .select(
        'display_name, bio, tagline, location, website_url, instagram_handle, artstation_handle, mediums, created_at, portfolio_public, is_banned'
      )
      .eq('id', id)
      .maybeSingle();
    if (!p || !p.portfolio_public || p.is_banned) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    const { data: posts } = await db
      .from(POSTS_TABLE)
      .select('id, caption, created_at')
      .eq('user_id', id)
      .not('image_data', 'is', null)
      .order('created_at', { ascending: false })
      .limit(30);

    return NextResponse.json(
      {
        name: p.display_name ?? null,
        bio: (p.bio as string | null)?.slice(0, 600) ?? null,
        tagline: p.tagline ?? null,
        location: p.location ?? null,
        website: safeWebsite(p.website_url),
        instagram: safeHandle(p.instagram_handle),
        artstation: safeHandle(p.artstation_handle),
        mediums: Array.isArray(p.mediums) ? (p.mediums as string[]).slice(0, 8) : [],
        since: p.created_at,
        works: (posts ?? []).map((w) => ({
          id: w.id as string,
          caption: ((w.caption as string | null) ?? '').slice(0, 200),
        })),
      },
      { headers: { 'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=600' } }
    );
  } catch (e) {
    logServerError('api/public/portfolio:GET', e);
    return NextResponse.json({ error: 'Error' }, { status: 500 });
  }
}
