import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

type CookieToSet = { name: string; value: string; options: CookieOptions };

export async function updateSession(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    console.error(
      '[atelier-os][middleware] Brak NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY. ' +
        'Sprawdź .env.local i zrestartuj `bun run dev`.'
    );
    return NextResponse.next({ request });
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet: CookieToSet[]) => {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // UWAGA: lista public MUSI być zsynchronizowana z PUBLIC_PREFIXES
  // i PUBLIC_EXACT w src/components/auth-gate.tsx. Jeśli rozjedziesz je —
  // jeden z dwóch strażników przekieruje użytkownika mimo drugiego,
  // a objawem będzie „klikam link i nic się nie dzieje”.
  //
  //   /               — publiczny, redakcyjny landing (papier i atrament).
  //                     MUSI być dopasowany dokładnie (===), a nie
  //                     prefiksem: `startsWith('/')` pasuje do każdej
  //                     ścieżki aplikacji i odblokowałoby cały panel.
  //   /forgot-password — publiczny formularz resetu (link z ekranu logowania)
  //   /reset-password  — ląduje tu link z maila (token_hash=…&type=recovery)
  //   /privacy         — polityka prywatności (RODO, musi być przed rejestracją)
  //   /terms           — regulamin (RODO, musi być przed rejestracją)
  const isPublic =
    pathname === '/' ||
    pathname.startsWith('/login') ||
    pathname.startsWith('/register') ||
    pathname.startsWith('/forgot-password') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/privacy') ||
    pathname.startsWith('/terms') ||
    pathname.startsWith('/auth');
  const isApi = pathname.startsWith('/api');

  if (!user && !isPublic && !isApi) {
    const requestUrl = request.nextUrl.clone();
    requestUrl.pathname = '/login';
    requestUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(requestUrl);
  }

  if (user && (pathname === '/login' || pathname === '/register')) {
    const requestUrl = request.nextUrl.clone();
    requestUrl.pathname = '/stats';
    return NextResponse.redirect(requestUrl);
  }

  return supabaseResponse;
}
