import { NextResponse, type NextRequest } from 'next/server';
import { updateSession } from '@/lib/supabase/middleware';
import { isCrossSiteMutation } from '@/lib/csrf';
import { pageCsp } from '@/lib/security-headers';

/**
 * Ścieżki, które MUSZĄ być serwowane bezpośrednio z `public/` / route
 * handlerów, BEZ pośrednictwa Supabase middleware. Każda z nich ma twarde
 * wymaganie po stronie przeglądarki, którego redirect/rewrite — nawet 200
 * z HTML-em — nie spełnia:
 *
 *   • /sw.js           — spec Chrome: skrypt service workera nie może być
 *                        „behind a redirect”. Objaw: SecurityError
 *                        „The script resource is behind a redirect”.
 *   • /manifest*       — parser manifestu Chrome'a wymaga surowego JSON.
 *                        Każda warstwa HTML kończy się błędem
 *                        „Line: 1, column: 1, Syntax error”, który blokuje
 *                        instalację PWA (a Chrome cache'uje ten werdykt po
 *                        URL — stąd tyle iteracji z manifestem).
 *   • /icons/*         — PNG (ImageResponse) i SVG; jeśli middleware zwróci
 *                        HTML, Chrome nie pobierze ikon do instalacji.
 *   • /offline.html    — fallback offline, serwowany z cache SW; musi
 *                        działać także przy wygasłej sesji (a więc BEZ
 *                        sprawdzania auth).
 *
 * Wszystkie te ścieżki i tak nie wymagają auth, więc bypass jest bezpieczny.
 */
function isPwaAssetPath(pathname: string): boolean {
  if (pathname === '/sw.js') return true;
  if (pathname === '/offline.html') return true;
  if (pathname.startsWith('/icons/')) return true;
  // Pokrywa wszystkie historyczne i bieżące URL-e manifestu:
  // /manifest-app.json, /manifest-data, /manifest-pwa.json,
  // /manifest.json, /manifest.webmanifest.
  if (pathname.startsWith('/manifest')) return true;
  return false;
}

function isPrivateApi(pathname: string): boolean {
  return (
    pathname.startsWith('/api/') &&
    !pathname.startsWith('/api/public/') &&
    pathname !== '/api/announcements'
  );
}

export async function middleware(request: NextRequest) {
  // Bezpiecznik nr 1: szybki bypass w ciele funkcji. Zadziała nawet wtedy,
  // gdy ktoś w przyszłości poluzuje `matcher` i middleware zacznie być
  // wywoływany dla ścieżek PWA. `NextResponse.next()` przepuszcza request
  // do normalnego routingu Next.js — czyli plik jest serwowany 1:1 z
  // `public/` lub obsługiwany przez route handler, bez żadnej ingerencji.
  if (isPwaAssetPath(request.nextUrl.pathname)) {
    return NextResponse.next();
  }

  // Reject state-changing API calls sent by another site (CSRF).
  if (
    isCrossSiteMutation({
      method: request.method,
      pathname: request.nextUrl.pathname,
      headers: request.headers,
    })
  ) {
    return NextResponse.json({ error: 'forbidden_origin' }, { status: 403 });
  }

  // The nonce travels to the layout and to Next.js in the request headers.
  const nonce = btoa(crypto.randomUUID());
  const csp = pageCsp(nonce, {
    supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
    dev: process.env.NODE_ENV === 'development',
  });
  request.headers.set('x-nonce', nonce);
  request.headers.set('Content-Security-Policy', csp);

  const response = await updateSession(request);
  response.headers.set('Content-Security-Policy', csp);
  // Private JSON must not stay in a browser or proxy cache.
  if (isPrivateApi(request.nextUrl.pathname)) response.headers.set('Cache-Control', 'no-store');
  return response;
}

export const config = {
  matcher: [
    /*
     * Wykluczenia (poza historycznymi z oryginału):
     *   • sw.js          — service worker nie może być „behind a redirect”
     *   • manifest       — wszystkie manifesty PWA (prefix, dowolny URL
     *                      zaczynający się od „manifest”)
     *   • offline.html   — fallback offline
     *   • icons/         — ikony PWA (PNG z /icons/png/* i SVG z /icons/)
     *   • dodatkowe rozszerzenia statyczne: ico, woff, woff2, ttf, otf
     *     (fonty i favicon — nie potrzebują sesji)
     *
     * `favicon\\.ico` — kropka escapowana. W oryginale było `favicon.ico`
     * bez escape'a: `.` matchował dowolny znak, więc `favicon-ico` też by
     * przeszedł. Poprawiam przy okazji — nie było to groźne, ale mylące.
     *
     * `manifest` jako prefix — wyklucza `/manifest-app.json`,
     * `/manifest-data`, `/manifest-pwa.json`, `/manifest.json`,
     * `/manifest.webmanifest`. Żadna inna trasa w aplikacji nie zaczyna
     * się od „manifest”, więc prefix jest bezpieczny.
     */
    '/((?!_next/static|_next/image|favicon\\.ico|sw\\.js|manifest|offline\\.html|icons/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff|woff2|ttf|otf)$).*)',
  ],
};
