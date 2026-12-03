import { NextResponse } from 'next/server';
import { z } from 'zod';
import type { User } from '@supabase/supabase-js';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getOrigin } from '@/lib/request-origin';
import { sendConfirmEmail } from '@/lib/mail';
import { checkRateLimit, clientIp } from '@/lib/rate-limit';

// nodemailer wymaga Node runtime (nie działa na edge).
export const runtime = 'nodejs';

const NEXT_PATH = '/stats';

const Body = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
});

type AdminClient = ReturnType<typeof createAdminSupabaseClient>;

/**
 * Wyszukiwanie konta po e-mailu bez `getUserByEmail`.
 *
 * `@supabase/auth-js@2.119.2` (zgodnie z `bun.lock`) **nie** eksponuje
 * `admin.auth.admin.getUserByEmail` — `bunx tsc --noEmit` zwraca TS2551
 * („Property 'getUserByEmail' does not exist on type 'GoTrueAdminApi'”).
 * Jedyną publiczną drogą w tej wersji jest paginacja `listUsers` +
 * filtrowanie po adresie po naszej stronie.
 *
 * Skala: osobisty projekt, `perPage = 1000` w praktyce oznacza jedną stronę.
 * Pętla i tak obsługuje wiele stron, ale ma twardy limit 1000 stron
 * (~1 mln kont) — nie chcemy wisieć wiecznie na chorym API.
 *
 * Brak konta → `{ user: null, error: null }` (listUsers nie zwraca 404
 * dla nieistniejącego adresu, po prostu brak go na liście).
 */
async function findUserByEmail(
  admin: AdminClient,
  email: string
): Promise<{ user: User | null; error: unknown }> {
  const target = email.toLowerCase();
  const perPage = 1000;

  for (let page = 1; page <= 1000; page++) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) return { user: null, error };

    const users = (data?.users ?? []) as User[];
    const match = users.find(
      (u) => typeof u.email === 'string' && u.email.toLowerCase() === target
    );
    if (match) return { user: match, error: null };

    if (users.length < perPage) return { user: null, error: null };
  }

  return { user: null, error: null };
}

export async function POST(req: Request) {
  const limit = checkRateLimit('authRegister', clientIp(req));
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Zbyt wiele prób rejestracji. Spróbuj ponownie za kilka minut.' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      }
    );
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Nieprawidłowy e-mail lub hasło (min. 8 znaków).' },
      { status: 400 }
    );
  }

  const { email, password } = parsed.data;
  const origin = getOrigin(req);

  let admin: AdminClient;
  try {
    admin = createAdminSupabaseClient();
  } catch (err) {
    console.error('[register] admin client unavailable', err);
    return NextResponse.json(
      { error: 'Rejestracja jest chwilowo niedostępna. Spróbuj później.' },
      { status: 500 }
    );
  }

  // --- 1) Sprawdzenie, czy konto już istnieje -------------------------
  //
  // `generateLink({ type: 'signup' })` na istniejący adres zwraca błąd, ale
  // nie mówi, czy konto jest potwierdzone, czy nie. Sprawdzamy to jawnie,
  // żeby:
  //   - niepotwierdzonym kontom zaktualizować hasło i wysłać maila powtórnie
  //     (dziś traciły hasło z drugiej próby i dostawały mylące 400),
  //   - potwierdzonym NIE zmieniać hasła po cichu — to byłby obejściowy
  //     reset hasła; do tego jest tylko `/forgot-password`.
  //
  // Uwaga: `auth-js@2.119.2` nie ma `getUserByEmail`, więc szukamy ręcznie
  // przez `listUsers` (patrz `findUserByEmail` wyżej).
  const lookup = await findUserByEmail(admin, email);
  if (lookup.error) {
    console.error('[register] findUserByEmail failed', lookup.error);
    return NextResponse.json(
      { error: 'Rejestracja jest chwilowo niedostępna. Spróbuj później.' },
      { status: 500 }
    );
  }

  const existingUser = lookup.user;

  if (existingUser) {
    if (existingUser.email_confirmed_at) {
      // Konto potwierdzone — nie dotykamy hasła. Kierujemy na login / reset.
      return NextResponse.json(
        {
          error:
            'Konto z tym adresem już istnieje. Zaloguj się albo użyj „Nie pamiętam hasła”.',
        },
        { status: 400 }
      );
    }

    // Konto istnieje, ale niepotwierdzone — traktujemy ponowną rejestrację
    // jak reset hasła na koncie „w zawieszeniu”: ustawiamy nowe hasło i
    // wysyłamy świeży link (magiclink, tak jak w resend).
    const { error: updateErr } = await admin.auth.admin.updateUserById(
      existingUser.id,
      { password }
    );
    if (updateErr) {
      console.error('[register] updateUserById failed', updateErr);
      return NextResponse.json(
        { error: 'Rejestracja jest chwilowo niedostępna. Spróbuj później.' },
        { status: 500 }
      );
    }

    const { data: linkData, error: linkErr } =
      await admin.auth.admin.generateLink({
        type: 'magiclink',
        email,
        options: { redirectTo: `${origin}${NEXT_PATH}` },
      });

    const token = linkData?.properties?.hashed_token;
    if (linkErr || !token) {
      console.error('[register] generateLink(magiclink) failed', linkErr);
      return NextResponse.json(
        { error: 'Rejestracja jest chwilowo niedostępna. Spróbuj później.' },
        { status: 500 }
      );
    }

    const link =
      `${origin}/auth/callback?token_hash=${encodeURIComponent(token)}` +
      `&type=magiclink&next=${encodeURIComponent(NEXT_PATH)}`;

    try {
      await sendConfirmEmail(email, link);
    } catch (err) {
      // Konto istniało wcześniej — NIE kasujemy go przy błędzie mailera.
      console.error('[register] sendConfirmEmail failed (existing)', err);
      return NextResponse.json(
        {
          error:
            'Nie udało się wysłać maila potwierdzającego. Spróbuj ponownie później.',
        },
        { status: 502 }
      );
    }

    return NextResponse.json({ ok: true });
  }

  // --- 2) Nowe konto --------------------------------------------------
  //
  // Tworzy konto (niepotwierdzone) i zwraca token, ale NIC nie wysyła.
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'signup',
    email,
    password,
    options: { redirectTo: `${origin}${NEXT_PATH}` },
  });

  const token = data?.properties?.hashed_token;
  const userId = data?.user?.id;

  if (error || !token || !userId) {
    // Nie zdradzamy, czy adres już istnieje w bazie.
    return NextResponse.json(
      {
        error:
          'Nie udało się utworzyć konta. Spróbuj się zalogować, wysłać link ponownie albo zresetować hasło.',
      },
      { status: 400 }
    );
  }

  const link =
    `${origin}/auth/callback?token_hash=${encodeURIComponent(token)}` +
    `&type=signup&next=${encodeURIComponent(NEXT_PATH)}`;

  try {
    await sendConfirmEmail(email, link);
  } catch (err) {
    // Konto bez wysłanego maila jest bezużyteczne i blokuje ponowną próbę
    // tym samym adresem — usuwamy je. (Endpoint resend tego NIE robi.)
    await admin.auth.admin.deleteUser(userId).catch(() => {});
    console.error('[register] sendConfirmEmail failed', err);
    return NextResponse.json(
      {
        error:
          'Nie udało się wysłać maila potwierdzającego. Spróbuj ponownie później.',
      },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
