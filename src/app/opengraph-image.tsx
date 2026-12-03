import { ImageResponse } from 'next/og';

/**
 * Dynamiczny obraz Open Graph (auto-generowany przez Next na podstawie
 * pliku). Next dokłada w HTML:
 *   <meta property="og:image"      content="/opengraph-image?…" />
 *   <meta name="twitter:image"     content="/opengraph-image?…" />
 *
 * Renderuje to Satori (`next/og` → `ImageResponse`). Satori wymaga, żeby
 * KAŻDY element z więcej niż jednym dzieckiem miał jawny
 * `display: 'flex'` (albo 'contents'/'none'). Jeżeli tego brakuje,
 * prerender wywala się komunikatem:
 *
 *   Expected <div> to have explicit "display: flex", "display: contents",
 *   or "display: none" if it has more than one child node.
 *
 * W tej wersji:
 *  - nie używamy <span> (tylko <div>, każdy z `display: 'flex'`),
 *  - nie używamy <br /> (każda linia to osobny <div>),
 *  - każdy <div> ma jawny `display: 'flex'` (nawet te z jednym dzieckiem),
 *  - wszystkie dzieci kontenera mają własny `display`, co eliminuje
 *    jakąkolwiek niejednoznaczność dla Satory.
 */
export const runtime = 'nodejs';
export const alt = 'Atelier OS — artistic development hub';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '100%',
          height: '100%',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '80px',
          background:
            'linear-gradient(135deg, #1c1a17 0%, #2a2521 60%, #3a2f27 100%)',
          color: '#f5f3ef',
          fontFamily: 'serif',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'flex',
            fontSize: 28,
            letterSpacing: '0.4em',
            textTransform: 'uppercase',
            opacity: 0.65,
            fontFamily: 'monospace',
          }}
        >
          Atelier OS
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 76,
            fontWeight: 500,
            marginTop: 32,
            lineHeight: 1.1,
          }}
        >
          Your artistic
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 76,
            fontWeight: 500,
            lineHeight: 1.1,
          }}
        >
          development hub
        </div>
        <div
          style={{
            display: 'flex',
            fontSize: 26,
            marginTop: 32,
            opacity: 0.75,
            fontFamily: 'monospace',
            letterSpacing: '0.15em',
          }}
        >
          AI MENTOR · PRACTICE · GALLERY
        </div>
      </div>
    ),
    size
  );
}
