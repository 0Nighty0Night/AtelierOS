import { ImageResponse } from 'next/og';

export const alt = 'Atelier OS — dziennik rysowania i społeczność artystów';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

/** Podgląd strony głównej (Google Discover, Discord, Messenger, X). */
export default function Image() {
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
          <div style={{ fontSize: 26, letterSpacing: 6, color: '#8a7f73', display: 'flex' }}>
            PRACOWNIA DLA ARTYSTÓW
          </div>
          <div style={{ fontSize: 132, lineHeight: 1.02, marginTop: 24, display: 'flex' }}>Atelier OS</div>
          <div style={{ fontSize: 42, fontStyle: 'italic', color: '#7d5a34', marginTop: 28, display: 'flex' }}>
            Rysuj po trochu. Codziennie. Wśród ludzi.
          </div>
          <div style={{ fontSize: 28, color: '#8a7f73', marginTop: 48, display: 'flex' }}>
            Rysunek dnia · dziennik serii · krytyka · Ściana prac
          </div>
        </div>
        <div
          style={{
            display: 'flex',
            width: 280,
            height: 280,
            marginLeft: 40,
            borderRadius: 56,
            background: '#7d5a34',
          }}
        >
          <svg width="280" height="280" viewBox="0 0 512 512">
            <path fill="#fbf8f1" d="M254 112H286L384 394H340L262 176L150 394H134Z" />
            <path d="M182 318Q262 300 344 312" fill="none" stroke="#e0a07a" strokeWidth="24" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    ),
    size
  );
}
