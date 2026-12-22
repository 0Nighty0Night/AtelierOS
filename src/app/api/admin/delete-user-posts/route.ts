import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';
import { decisionSchema, REASON_REQUIRED, recordDecision } from '@/lib/moderation';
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
  if (body.userId === gate.userId) {
    return NextResponse.json(
      { error: 'Nie możesz usunąć wszystkich własnych postów tą drogą.' },
      { status: 400 }
    );
  }

  const decision = decisionSchema.safeParse(body);
  if (!decision.success) return NextResponse.json({ error: REASON_REQUIRED }, { status: 400 });

  try {
    const admin = createServiceClient();
    const { data: removed, error } = await admin
      .from(POSTS_TABLE)
      .delete()
      .eq('user_id', body.userId)
      .select('id');

    if (error) {
      logServerError('api/admin/delete-user-posts:delete', error);
      return NextResponse.json(
        { error: 'Nie udało się usunąć postów.' },
        { status: 500 }
      );
    }
    await logAdminAction(gate.userId, 'delete_user_posts', { type: 'user', id: body.userId }, decision.data);
    if (removed && removed.length > 0) {
      await recordDecision(admin, {
        ...decision.data,
        userId: body.userId as string,
        adminId: gate.userId,
        action: 'posts_removed',
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/admin/delete-user-posts:POST', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
