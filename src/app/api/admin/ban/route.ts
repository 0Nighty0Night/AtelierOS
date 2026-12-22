import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';
import { decisionSchema, REASON_REQUIRED, recordDecision } from '@/lib/moderation';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const body = ((await readJson(req)) ?? {}) as {
    userId?: string;
    reason?: string;
  };

  if (!isUuid(body.userId)) {
    return NextResponse.json(
      { error: 'Nieprawidłowe userId.' },
      { status: 400 }
    );
  }
  if (body.userId === gate.userId) {
    return NextResponse.json(
      { error: 'Nie możesz zbanować samego siebie.' },
      { status: 400 }
    );
  }

  const decision = decisionSchema.safeParse(body);
  if (!decision.success) return NextResponse.json({ error: REASON_REQUIRED }, { status: 400 });
  const reason = decision.data.reason.slice(0, 500);

  try {
    const admin = createServiceClient();

    const { data: target, error: readError } = await admin
      .from('profiles')
      .select('is_admin, is_banned')
      .eq('id', body.userId)
      .maybeSingle();

    if (readError) {
      logServerError('api/admin/ban:read', readError);
      return NextResponse.json(
        { error: 'Nie udało się odczytać profilu.' },
        { status: 500 }
      );
    }
    if (!target) {
      return NextResponse.json({ error: 'Brak profilu.' }, { status: 404 });
    }
    if (target.is_admin) {
      return NextResponse.json(
        { error: 'Nie można zbanować administratora.' },
        { status: 400 }
      );
    }
    if (target.is_banned) {
      return NextResponse.json({ ok: true });
    }

    const { error } = await admin
      .from('profiles')
      .update({
        is_banned: true,
        banned_at: new Date().toISOString(),
        banned_reason: reason,
        banned_by: gate.userId,
      })
      .eq('id', body.userId);

    if (error) {
      logServerError('api/admin/ban:update', error);
      return NextResponse.json(
        { error: 'Nie udało się zbanować konta.' },
        { status: 500 }
      );
    }

    await admin.from('bans').insert({
      user_id: body.userId,
      admin_id: gate.userId,
      reason,
    });

    await logAdminAction(gate.userId, 'ban', { type: 'user', id: body.userId }, { reason });
    await recordDecision(admin, {
      ...decision.data,
      userId: body.userId as string,
      adminId: gate.userId,
      action: 'account_suspended',
    });
    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/admin/ban:POST', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
