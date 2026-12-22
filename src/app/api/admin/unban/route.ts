import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const body = ((await readJson(req)) ?? {}) as { userId?: string };
  if (!isUuid(body.userId)) {
    return NextResponse.json(
      { error: 'Nieprawidłowe userId.' },
      { status: 400 }
    );
  }

  try {
    const admin = createServiceClient();

    const { error } = await admin
      .from('profiles')
      .update({
        is_banned: false,
        banned_at: null,
        banned_reason: null,
        banned_by: null,
      })
      .eq('id', body.userId);

    if (error) {
      logServerError('api/admin/unban:update', error);
      return NextResponse.json(
        { error: 'Nie udało się odbanować konta.' },
        { status: 500 }
      );
    }

    // Zamykamy wszystkie otwarte wpisy w historii banów.
    await admin
      .from('bans')
      .update({ lifted_at: new Date().toISOString() })
      .eq('user_id', body.userId)
      .is('lifted_at', null);
    await logAdminAction(gate.userId, 'unban', { type: 'user', id: body.userId });

    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/admin/unban:POST', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
