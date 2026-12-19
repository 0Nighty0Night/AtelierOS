import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, isUuid } from '@/lib/admin-server';

export const runtime = 'nodejs';

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

/** Obraz posta z portfolio — tylko gdy autor je upublicznił i nie jest zbanowany. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; postId: string }> }
) {
  const { id, postId } = await params;
  if (!isUuid(id) || !isUuid(postId)) return new NextResponse(null, { status: 404 });

  const db = createServiceClient();
  const [{ data: p }, { data: post }] = await Promise.all([
    db.from('profiles').select('portfolio_public, is_banned').eq('id', id).maybeSingle(),
    db.from(POSTS_TABLE).select('image_data').eq('id', postId).eq('user_id', id).maybeSingle(),
  ]);
  const m = p?.portfolio_public && !p.is_banned ? DATA_URL.exec(String(post?.image_data)) : null;
  if (!m) return new NextResponse(null, { status: 404 });

  return new NextResponse(Buffer.from(m[2], 'base64'), {
    headers: {
      'Content-Type': m[1],
      'Cache-Control': 'public, max-age=600, s-maxage=3600',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
