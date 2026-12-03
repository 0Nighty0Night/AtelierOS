import { ImageResponse } from 'next/og';

/**
 * Dynamiczny obraz Open Graph dla całej aplikacji.
 *
 * Next auto-generuje na jego podstawie:
 *   <meta property="og:image"       content="/opengraph-image?…" />
 *   <meta name="twitter:image"      content="/opengraph-image?…" />
 *
 * Dzięki temu `generateMetadata()` w layout.tsx nie musi ręcznie
 * wskazywać URL obrazka — wystarczy ustawić `openGraph.title/description`
 * i `twitter.card`.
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
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          padding: '80px',
          textAlign: 'center',
          background:
            'linear-gradient(135deg, #1c1a17 0%, #2a2521 60%, #3a2f27 100%)',
          color: '#f5f3ef',
          fontFamily: 'serif',
        }}
      >
        <div
          style={{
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
            fontSize: 76,
            marginTop: 32,
            fontWeight: 500,
            lineHeight: 1.1,
            maxWidth: 900,
          }}
        >
          Your artistic
          <br />
          development hub
        </div>
        <div
          style={{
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
