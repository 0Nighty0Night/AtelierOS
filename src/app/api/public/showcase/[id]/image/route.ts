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

  const { data } = await createServiceClient()
    .from(POSTS_TABLE)
    .select('image_data, curated_at')
    .eq('id', id)
    .maybeSingle();
  const m = data?.curated_at ? DATA_URL.exec(String(data.image_data)) : null;
  if (!m) return new NextResponse(null, { status: 404 });

  return new NextResponse(Buffer.from(m[2], 'base64'), {
    headers: {
      'Content-Type': m[1],
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
