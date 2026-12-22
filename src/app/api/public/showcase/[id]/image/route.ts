import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, isUuid } from '@/lib/admin-server';

export const runtime = 'nodejs';

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

/** Obraz wyróżnionego posta jako zwykły plik (cache'owalny) — tylko dla `curated_at`. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  if (!isUuid(id)) return new NextResponse(null, { status: 404 });

  const db = createServiceClient();
  const { data } = await db
    .from(POSTS_TABLE)
    .select('image_data, curated_at, user_id')
    .eq('id', id)
    .maybeSingle();
  if (!data?.curated_at) return new NextResponse(null, { status: 404 });

  // Same rule as the showcase list and the portfolio: a banned author is hidden.
  const { data: author, error } = await db
    .from('profiles')
    .select('is_banned')
    .eq('id', data.user_id)
    .maybeSingle();
  const m = !error && !author?.is_banned ? DATA_URL.exec(String(data.image_data)) : null;
  if (!m) return new NextResponse(null, { status: 404 });

  return new NextResponse(Buffer.from(m[2], 'base64'), {
    headers: {
      'Content-Type': m[1],
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
