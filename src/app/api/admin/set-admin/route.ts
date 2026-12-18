import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';

export const runtime = 'nodejs';

/**
 * POST /api/admin/set-admin — nadanie lub odebranie rangi administratora.
 *
 * Odpowiednik `supabase/admin-grant.sql` / `admin-revoke.sql`, ale z panelu
 * `/admin`. Wymaga `requireAdmin()` (sesja + `profiles.is_admin = true`),
 * więc wołający musi być adminem — inaczej 401/403.
 *
 * Zasady bezpieczeństwa (lustrzane do `ban/route.ts`):
 *  • walidacja UUID (400),
 *  • `isAdmin` musi być booleanem (400),
 *  • blokada samodzielnego ODEBRANIA rangi (400) — chroni przed wykluczeniem
 *    ostatniego admina z systemu przez własny klik,
 *  • blokada nadania rangi zbanowanemu kontu (400) — spójne z ban/route.ts,
 *    gdzie nie można zbanować admina,
 *  • idempotencja: jeśli target już jest w pożądanym stanie, zwracamy 200
 *    bez zapisu.
 */
export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const body = (await req.json().catch(() => ({}))) as {
    userId?: string;
    isAdmin?: boolean;
  };

  if (!isUuid(body.userId)) {
    return NextResponse.json(
      { error: 'Nieprawidłowe userId.' },
      { status: 400 }
    );
  }
  if (typeof body.isAdmin !== 'boolean') {
    return NextResponse.json(
      { error: 'Pole isAdmin musi być typu boolean.' },
      { status: 400 }
    );
  }

  const nextIsAdmin = body.isAdmin;

  if (body.userId === gate.userId) {
    if (!nextIsAdmin) {
      return NextResponse.json(
        { error: 'Nie możesz odebrać rangi administratora sobie samemu.' },
        { status: 400 }
      );
    }
    // Zwiększenie uprawnień samemu sobie nie zmienia stanu — no-op.
    return NextResponse.json({ ok: true });
  }

  try {
    const admin = createServiceClient();

    const { data: target, error: readError } = await admin
      .from('profiles')
      .select('is_admin, is_banned')
      .eq('id', body.userId)
      .maybeSingle();

    if (readError) {
      logServerError('api/admin/set-admin:read', readError);
      return NextResponse.json(
        { error: 'Nie udało się odczytać profilu.' },
        { status: 500 }
      );
    }
    if (!target) {
      return NextResponse.json({ error: 'Brak profilu.' }, { status: 404 });
    }
    if (target.is_banned && nextIsAdmin) {
      return NextResponse.json(
        { error: 'Nie można nadać rangi administratora zbanowanemu kontu.' },
        { status: 400 }
      );
    }
    if ((target.is_admin === true) === nextIsAdmin) {
      // Idempotencja — target już jest w pożądanym stanie.
      return NextResponse.json({ ok: true });
    }

    const { error } = await admin
      .from('profiles')
      .update({ is_admin: nextIsAdmin })
      .eq('id', body.userId);

    if (error) {
      logServerError('api/admin/set-admin:update', error);
      return NextResponse.json(
        { error: 'Nie udało się zmienić rangi.' },
        { status: 500 }
      );
    }

    await logAdminAction(gate.userId, nextIsAdmin ? 'grant_admin' : 'revoke_admin', { type: 'user', id: body.userId });
    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/admin/set-admin:POST', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
