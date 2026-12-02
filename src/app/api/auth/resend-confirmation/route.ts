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
});

/**
 * Ponowna wysyłka maila potwierdzającego.
 *
 * Bezpieczeństwo:
 *  - odpowiedź jest identyczna dla adresu istniejącego, potwierdzonego i
 *    nieistniejącego (żadnej enumeracji kont),
 *  - NIE usuwamy konta przy błędzie wysyłki — konto mogło istnieć wcześniej,
 *  - osobny koszyk limitera (`authResend`), niezależny od rejestracji.
 */
export async function POST(req: Request) {
  const limit = checkRateLimit('authResend', clientIp(req));
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'Zbyt wiele prób. Spróbuj ponownie za kilka minut.' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      }
    );
  }

  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Nieprawidłowy adres e-mail.' },
      { status: 400 }
    );
  }

  const { email } = parsed.data;
  const origin = getOrigin(req);

  let admin: ReturnType<typeof createAdminSupabaseClient>;
  try {
    admin = createAdminSupabaseClient();
  } catch (err) {
    console.error('[resend-confirmation] admin client unavailable', err);
    return NextResponse.json(
      { error: 'Wysyłka jest chwilowo niedostępna. Spróbuj później.' },
      { status: 500 }
    );
  }

  // `generateLink` na istniejące, niepotwierdzone konto zwraca świeży token
  // (i unieważnia poprzedni link). Dla adresu potwierdzonego lub nieznanego
  // zwraca błąd — wtedy kończymy cicho.
  const { data, error } = await admin.auth.admin.generateLink({
    type: 'signup',
    email,
    options: { redirectTo: `${origin}${NEXT_PATH}` },
  });

  const token = data?.properties?.hashed_token;
  if (error || !token) return NextResponse.json({ ok: true });

  const link =
    `${origin}/auth/callback?token_hash=${encodeURIComponent(token)}` +
    `&type=signup&next=${encodeURIComponent(NEXT_PATH)}`;

  try {
    await sendConfirmEmail(email, link);
  } catch (err) {
    // Błąd infrastruktury, nie informacja o koncie — można go pokazać.
    console.error('[resend-confirmation] sendConfirmEmail failed', err);
    return NextResponse.json(
      { error: 'Nie udało się wysłać maila. Spróbuj ponownie za kilka minut.' },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
