import { NextResponse } from 'next/server';
import { z } from 'zod';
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

  let admin: ReturnType<typeof createAdminSupabaseClient>;
  try {
    admin = createAdminSupabaseClient();
  } catch (err) {
    console.error('[register] admin client unavailable', err);
    return NextResponse.json(
      { error: 'Rejestracja jest chwilowo niedostępna. Spróbuj później.' },
      { status: 500 }
    );
  }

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
