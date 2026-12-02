import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { getOrigin } from '@/lib/request-origin';
import { sendConfirmEmail } from '@/lib/mail';

// nodemailer wymaga Node runtime (nie działa na edge).
export const runtime = 'nodejs';

const NEXT_PATH = '/stats';

const Body = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
});

/**
 * Prosty limiter per-IP. Wystarcza jako bezpiecznik przed masowym wysyłaniem
 * maili; na serverless (Vercel) licznik żyje tylko w obrębie instancji.
 */
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((ts) => now - ts < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);

  if (hits.size > 5000) {
    for (const [key, times] of hits) {
      if (times.every((ts) => now - ts >= WINDOW_MS)) hits.delete(key);
    }
  }

  return recent.length > MAX_PER_WINDOW;
}

function clientIp(req: Request): string {
  const first = (value: string | null) =>
    value?.split(',')[0]?.trim() || null;
  return (
    first(req.headers.get('x-forwarded-for')) ??
    first(req.headers.get('x-real-ip')) ??
    'unknown'
  );
}

export async function POST(req: Request) {
  if (rateLimited(clientIp(req))) {
    return NextResponse.json(
      { error: 'Zbyt wiele prób rejestracji. Spróbuj ponownie za kilka minut.' },
      { status: 429 }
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
  const admin = createAdminSupabaseClient();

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
          'Nie udało się utworzyć konta. Spróbuj się zalogować lub zresetować hasło.',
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
    // tym samym adresem — usuwamy je.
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
