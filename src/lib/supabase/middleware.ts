import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient, type CookieOptions } from '@supabase/ssr';

type CookieToSet = { name: string; value: string; options: CookieOptions };

/**
 * Odświeżanie sesji Supabase na warstwie middleware.
 *
 * Wywoływane z `middleware.ts` (korzeń repo) dla KAŻDEGO requestu, który
 * nie jest statykiem. Zadania tej funkcji są wąskie i celowo ograniczone:
 *
 *  1. Odświeżyć token sesji Supabase (i przepisać cookie do `response`)
 *     ZANIM request trafi do RSC / route handlera. Bez tego wygasłe
 *     access tokeny powodowałyby 401 na chronionych API i migotanie UI
 *     przy każdej nawigacji.
 *  2. Zalogowanego użytkownika na `/login` i `/register` odesłać na `/stats`
 *     — nie ma sensu pokazywać formularza osobie, która już ma sesję.
 *
 * ŚWIADOMIE NIE blokujemy tu niezalogowanych na trasach chronionych.
 * Ten redirect robi `AuthGate` z `layout.tsx` — middleware nie ma
 * dostępu do definicji „które trasy są chronione” i duplikowanie tej
 * logiki skończyłoby się dwoma źródłami prawdy. Trasy publiczne
 * (np. `/privacy`, `/terms`) muszą działać bez sesji, a API ma własne
 * guardy po stronie route handlerów.
 *
 * `getUser()` zamiast `getSession()` — `getSession()` czyta cookie
 * bez walidacji (nie wykryje sfałszowanego / wygasłego JWT). `getUser()`
 * woła `/auth/v1/user` w Supabase, dostajemy pewność, że token jest
 * ważny, a klient przy okazji odświeża go i wywołuje `setAll`.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Brak env → przepuszczamy bez przeszkód. W devie pierwszy request
  // do klienta Supabase i tak rzuci czytelnym błędem (patrz client.ts),
  // więc nie warto robić tu 500 na CAŁEJ aplikacji (łącznie z /login).
  if (!url || !key) {
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet: CookieToSet[]) => {
        // Nowe cookie trzeba wstawić w DWÓCH miejscach:
        //  1) `request.cookies` — warstwy niżej (RSC, route handlery)
        //     muszą widzieć już zaktualizowaną sesję,
        //  2) `response.cookies` — świeże cookie musi wrócić do przeglądarki.
        // Zamiana `response` na nowy `NextResponse.next({ request })`
        // jest konieczna — wcześniejsza odpowiedź nie zobaczy
        // podmienionego requestu.
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;
  const isAuthPage = pathname === '/login' || pathname === '/register';

  // Zalogowany na /login lub /register → do aplikacji. Czyścimy query
  // string (`?error=…` z formularza logowania nie ma sensu na /stats)
  // i hash — żeby redirect nie ciągnął śmieci z poprzedniej strony.
  if (user && isAuthPage) {
    const target = request.nextUrl.clone();
    target.pathname = '/stats';
    target.search = '';
    target.hash = '';
    return NextResponse.redirect(target);
  }

  return response;
}
