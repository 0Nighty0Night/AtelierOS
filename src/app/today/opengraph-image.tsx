import { ImageResponse } from 'next/og';
import { dailyPrompt } from '@/lib/daily-prompt';

export const alt = 'Rysunek dnia — Atelier OS';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';
// Zadanie zależy od daty — nie cache'ujemy obrazka na etapie builda.
export const dynamic = 'force-dynamic';

/** Podgląd linku (Discord, Messenger, X): dzisiejszy temat i ograniczenie. */
export default function Image() {
  const p = dailyPrompt(new Date(), 'pl');
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 80,
          background: '#f4efe5',
          color: '#1f1914',
          fontFamily: 'Georgia, serif',
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 6, color: '#8a7f73', display: 'flex' }}>
          ATELIER OS · RYSUNEK DNIA
        </div>
        <div style={{ fontSize: 96, lineHeight: 1.05, marginTop: 36, display: 'flex' }}>
          {p.subject}
        </div>
        <div style={{ fontSize: 44, fontStyle: 'italic', color: '#7d5a34', marginTop: 36, display: 'flex' }}>
          {p.twist}
        </div>
        <div style={{ fontSize: 26, color: '#8a7f73', marginTop: 56, display: 'flex' }}>
          atelieros.dev/today
        </div>
      </div>
    ),
    size
  );
}
