import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getOrigin } from '@/lib/request-origin';
import { sendResetEmail } from '@/lib/mail';
import { checkRateLimit, clientIp } from '@/lib/rate-limit';
import { readJson } from '@/lib/read-json';

// nodemailer wymaga Node runtime (nie działa na edge).
export const runtime = 'nodejs';

const Body = z.object({
  email: z.string().trim().toLowerCase().email(),
});

/**
 * Wysyła link do ustawienia nowego hasła (`type=recovery`).
 *
 * Odpowiedź jest identyczna dla konta istniejącego i nieistniejącego —
 * endpoint nie nadaje się do enumeracji adresów.
 *
 * Pole `error` zawiera stabilne kody (`rate_limited`, `invalid_email`,
 * `unavailable`, `send_failed`). Tłumaczenie robi klient przez i18n —
 * wcześniej te teksty leciały po polsku na każdym języku UI.
 *
 * Link prowadzi do `/forgot-password?token_hash=…&type=recovery` — jednej
 * trasy obsługującej zarówno prośbę o link, jak i ustawienie nowego hasła.
 * Stare linki (`/reset-password?…`) są przekierowywane w
 * `src/app/reset-password/page.tsx` i dalej trafiają do tej samej strony.
 */
export async function POST(req: Request) {
  const limit = checkRateLimit('authForgot', clientIp(req));
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'rate_limited' },
      {
        status: 429,
        headers: { 'Retry-After': String(limit.retryAfterSeconds) },
      }
    );
  }

  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_email' }, { status: 400 });
  }

  const { email } = parsed.data;
  const origin = getOrigin(req);
  const ok = NextResponse.json({ ok: true });

  let admin: ReturnType<typeof createAdminSupabaseClient>;
  try {
    admin = createAdminSupabaseClient();
  } catch (err) {
    console.error('[forgot-password] admin client unavailable', err);
    return NextResponse.json({ error: 'unavailable' }, { status: 500 });
  }

  const { data, error } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo: `${origin}/forgot-password` },
  });

  // Brak konta, konto tylko przez Google (bez hasła) albo adres już
  // odświeżony — w każdym z tych przypadków odpowiadamy `ok`.
  const token = data?.properties?.hashed_token;
  if (error || !token) return ok;

  const link =
    `${origin}/forgot-password?token_hash=${encodeURIComponent(token)}` +
    `&type=recovery`;

  try {
    await sendResetEmail(email, link);
  } catch (err) {
    console.error('[forgot-password] sendResetEmail failed', err);
    return NextResponse.json({ error: 'send_failed' }, { status: 502 });
  }

  return ok;
}
