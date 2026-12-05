import { ImageResponse } from 'next/og';

/**
 * Generuje PRAWDZIWE ikony PNG dla manifestu PWA (192x192 i 512x512).
 *
 * Dlaczego nie statyczne PNG w `public/`: nie da się ich sensownie
 * utrzymywać w repo bez binarek, a SVG `sizes: "any"` bywa odrzucany
 * przez weryfikację instalowalności Chrome w niektórych wersjach.
 * `ImageResponse` z `next/og` renderuje PNG przy build-time (dzięki
 * `generateStaticParams`) — bez zależności zewnętrznych, bez ręcznego
 * wrzucania plików.
 *
 * Generujemy tylko dwa rozmiary wymagane przez Chrome do instalacji:
 * 192 (wymóg minimalny) i 512 (wymóg do „bogatych” ikon, splash screen
 * na Androidzie, ekran skrótu).
 */
export function generateStaticParams() {
  return [{ size: '192' }, { size: '512' }];
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ size: string }> }
) {
  const { size: sizeStr } = await params;
  const size = sizeStr === '512' ? 512 : 192;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          // Gradient jak w icon.svg — spójność z faviconą.
          background: 'linear-gradient(135deg, #8a6a3a 0%, #c97a52 100%)',
          color: '#f4f0e6',
          fontSize: Math.round(size * 0.5),
          fontWeight: 700,
          letterSpacing: '-0.03em',
        }}
      >
        A
      </div>
    ),
    { width: size, height: size }
  );
}
