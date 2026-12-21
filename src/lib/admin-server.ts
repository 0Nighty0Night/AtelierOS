import 'server-only';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';

/**
 * Nazwa tabeli z postami. W schemacie z 0001_init.sql tabela postów to
 * `posts` (FK z 0010: `pinned_post_id uuid references public.posts(id)`).
 * Jeśli w Twoim projekcie obowiązuje inna nazwa — zmień TYLKO tutaj,
 * cała reszta (5 endpointów /api/admin/*) podłapie zmianę.
 */
export const POSTS_TABLE = 'posts';

export type AdminGate =
  | { ok: true; userId: string }
  | { ok: false; status: number; error: string };

/**
 * Bramka dla wszystkich endpointów /api/admin/*.
 *
 * - Wymaga zalogowanego użytkownika (401 bez sesji).
 * - Wymaga `is_admin = true` w profilu (403 dla nie-adminów).
 * - Czyta flagę przez service-role, żeby ominąć RLS `profiles select own`
 *   (bez tego każdy nie-admin dostałby `null` i 403 „z niewłaściwego powodu").
 */
export async function requireAdmin(): Promise<AdminGate> {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return { ok: false, status: 401, error: 'Nie zalogowany.' };
    }

    const admin = createServiceClient();
    const { data, error } = await admin
      .from('profiles')
      .select('is_admin')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      // Never echo raw PostgREST/Postgres messages to the client.
      console.error('[requireAdmin] profile lookup failed', error);
      return { ok: false, status: 500, error: 'Błąd serwera' };
    }
    if (!data?.is_admin) {
      return { ok: false, status: 403, error: 'Brak uprawnień.' };
    }

    return { ok: true, userId: user.id };
  } catch (e) {
    console.error('[requireAdmin] failed', e);
    return { ok: false, status: 500, error: 'Błąd serwera' };
  }
}

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/**
 * Zapisuje działanie admina w `admin_actions` (migracja 0043). Best-effort:
 * brak tabeli albo błąd bazy NIGDY nie przerywa właściwej operacji.
 */
export async function logAdminAction(
  adminId: string,
  action: string,
  target?: { type?: string; id?: string },
  meta?: Record<string, unknown>
): Promise<void> {
  try {
    await createServiceClient().from('admin_actions').insert({
      admin_id: adminId,
      action,
      target_type: target?.type ?? null,
      target_id: target?.id ?? null,
      meta: meta ?? null,
    });
  } catch {
    /* tabela może jeszcze nie istnieć — dziennik jest opcjonalny */
  }
}
