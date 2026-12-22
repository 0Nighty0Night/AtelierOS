import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { bannedResponseIfBanned } from '@/lib/ban-check';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { emailConfirms } from '@/lib/account-export';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const SCOPE = 'api/settings/delete-account:POST';

const bodySchema = z.object({ confirmEmail: z.string().max(320) });

/**
 * Trwałe usunięcie konta. Kasuje użytkownika w Supabase Auth; wszystkie
 * tabele z danymi mają FK do auth.users z ON DELETE CASCADE (albo SET NULL
 * dla pól typu „kto zatwierdził”), więc znika profil, galeria, posty,
 * wiadomości, oceny, sesje itd. Sprawdzone na sucho na bazie 2026-12-20.
 *
 * Blokady:
 * - zbanowane konto (403) — inaczej ban dałoby się zdjąć usunięciem konta
 *   i ponowną rejestracją na ten sam adres (rekord `bans` też by zniknął);
 * - administrator (409) — najpierw trzeba odebrać uprawnienia;
 * - wpisany e-mail musi zgadzać się z adresem konta (400, `email_mismatch`).
 */
export async function POST(req: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const admin = createServiceClient();
  const banned = await bannedResponseIfBanned(admin, user.id);
  if (banned) return banned;

  const limit = checkRateLimit('accountDelete', user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT, code: 'invalid_input' }, { status: 400 });
  }
  if (!emailConfirms(parsed.data.confirmEmail, user.email)) {
    return NextResponse.json(
      { error: 'Adres e-mail nie zgadza się z adresem konta.', code: 'email_mismatch' },
      { status: 400 }
    );
  }

  const profile = await admin.from('profiles').select('is_admin').eq('id', user.id).maybeSingle();
  if (profile.error) {
    logServerError(SCOPE, profile.error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (profile.data?.is_admin === true) {
    return NextResponse.json(
      { error: 'Konto administratora nie może się usunąć. Najpierw odbierz uprawnienia.', code: 'admin_account' },
      { status: 409 }
    );
  }

  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) {
    logServerError(SCOPE, error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  // Czyści ciasteczka sesji. Użytkownika już nie ma, więc błąd odwołania
  // tokenu na serwerze Auth jest spodziewany i nieistotny.
  await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);

  return NextResponse.json({ deleted: true });
}
