import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  const b = (await req.json().catch(() => ({}))) as { commentId?: string };
  if (!isUuid(b.commentId)) {
    return NextResponse.json({ error: 'Nieprawidłowe commentId.' }, { status: 400 });
  }
  const { error } = await createServiceClient()
    .from('post_comments')
    .delete()
    .eq('id', b.commentId);
  if (error) {
    logServerError('api/admin/delete-comment', error);
    return NextResponse.json({ error: 'Nie udało się usunąć komentarza.' }, { status: 500 });
  }
  await logAdminAction(gate.userId, 'delete_comment', { type: 'comment', id: b.commentId });
  return NextResponse.json({ ok: true });
}
