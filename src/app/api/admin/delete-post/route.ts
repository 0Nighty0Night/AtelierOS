import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const body = (await req.json().catch(() => ({}))) as { postId?: string };
  if (!isUuid(body.postId)) {
    return NextResponse.json(
      { error: 'Nieprawidłowe postId.' },
      { status: 400 }
    );
  }

  try {
    const admin = createServiceClient();
    const { error } = await admin
      .from(POSTS_TABLE)
      .delete()
      .eq('id', body.postId);

    if (error) {
      logServerError('api/admin/delete-post:delete', error);
      return NextResponse.json(
        { error: 'Nie udało się usunąć posta.' },
        { status: 500 }
      );
    }
    await logAdminAction(gate.userId, 'delete_post', { type: 'post', id: body.postId });
    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/admin/delete-post:POST', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
