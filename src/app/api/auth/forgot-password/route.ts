import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getOrigin } from '@/lib/request-origin';
import { sendResetEmail } from '@/lib/mail';
import { checkRateLimit, clientIp } from '@/lib/rate-limit';

// nodemailer wymaga Node runtime (nie działa na edge).
export const runtime = 'nodejs';

const Body = z.object({
  email: z.string().trim().toLowerCase().email(),
});

/**
 * Wysyła link do ustawienia nowego hasła (`type=recovery`).
 *
 * Odpowiedź jest taka sama dla konta istniejącego i nieistniejącego —
 * endpoint nie nadaje się do enumeracji adresów.
 */
export async function POST(req: Request) {
  const limit = checkRateLimit('authForgot', clientIp(req));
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
  const ok = NextResponse.json({ ok: true });

  let admin: ReturnType<typeof createAdminSupabaseClient>;
  try {
    admin = createAdminSupabaseClient();
  } catch (err) {
    console.error('[forgot-password] admin client unavailable', err);
    return NextResponse.json(
      { error: 'Reset hasła jest chwilowo niedostępny. Spróbuj później.' },
      { status: 500 }
    );
  }

  const { data, error } = await admin.auth.admin.generateLink({
    type: 'recovery',
    email,
    options: { redirectTo: `${origin}/reset-password` },
  });

  // Brak konta, konto tylko przez Google (bez hasła) albo adres już
  // odświeżony — w każdym z tych przypadków odpowiadamy `ok`.
  const token = data?.properties?.hashed_token;
  if (error || !token) return ok;

  const link =
    `${origin}/reset-password?token_hash=${encodeURIComponent(token)}` +
    `&type=recovery`;

  try {
    await sendResetEmail(email, link);
  } catch (err) {
    console.error('[forgot-password] sendResetEmail failed', err);
    return NextResponse.json(
      { error: 'Nie udało się wysłać maila. Spróbuj ponownie za kilka minut.' },
      { status: 502 }
    );
  }

  return ok;
}
