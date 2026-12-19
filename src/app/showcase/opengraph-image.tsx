import { ImageResponse } from 'next/og';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE } from '@/lib/admin-server';

export const alt = 'Ściana — Atelier OS';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
export const revalidate = 3600;

/** Podgląd linku: tytuł + najnowsza wyróżniona praca (jeśli jest). */
export default async function Image() {
  let art: string | null = null;
  try {
    const { data } = await createServiceClient()
      .from(POSTS_TABLE)
      .select('image_data')
      .not('curated_at', 'is', null)
      .order('curated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    const v = data?.image_data as string | undefined;
    // satori renderuje tylko png/jpeg; webp pomijamy, żeby nie wywrócić obrazka
    if (v && /^data:image\/(png|jpeg);base64,/.test(v) && v.length < 4_000_000) art = v;
  } catch {
    /* bez grafiki — sam napis */
  }
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          padding: 80,
          background: '#f4efe5',
          color: '#1f1914',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ fontSize: 28, letterSpacing: 6, color: '#8a7f73', display: 'flex' }}>
            ATELIER OS · OTWARTA PRACOWNIA
          </div>
          <div style={{ fontSize: 150, marginTop: 24, display: 'flex' }}>Ściana</div>
          <div style={{ fontSize: 38, fontStyle: 'italic', color: '#7d5a34', display: 'flex' }}>
            Prawdziwe rysunki. Bez filtrów, bez AI.
          </div>
        </div>
        {art && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={art}
            alt=""
            width={380}
            height={470}
            style={{ objectFit: 'cover', marginLeft: 48, border: '8px solid #fbf8f1' }}
          />
        )}
      </div>
    ),
    size
  );
}
