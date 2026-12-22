import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/**
 * Odrzuca wszystkie otwarte zgłoszenia danego posta (post zostaje).
 * Usunięcie posta robi /api/admin/delete-post — zgłoszenia znikają wtedy
 * kaskadowo (FK `on delete cascade` w 0027_reports.sql).
 */
export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const body = ((await readJson(req)) ?? {}) as { postId?: string };
  if (!isUuid(body.postId)) {
    return NextResponse.json(
      { error: 'Nieprawidłowe postId.' },
      { status: 400 }
    );
  }

  const { error } = await createServiceClient()
    .from('reports')
    .update({
      status: 'dismissed',
      resolved_at: new Date().toISOString(),
      resolved_by: gate.userId,
    })
    .eq('post_id', body.postId)
    .eq('status', 'open');

  if (error) {
    logServerError('api/admin/dismiss-reports:update', error);
    return NextResponse.json(
      { error: 'Nie udało się odrzucić zgłoszeń.' },
      { status: 500 }
    );
  }
  await logAdminAction(gate.userId, 'dismiss_reports', { type: 'post', id: body.postId });
  return NextResponse.json({ ok: true });
}
