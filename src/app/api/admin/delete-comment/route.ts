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
  const b = ((await readJson(req)) ?? {}) as { commentId?: string };
  if (!isUuid(b.commentId)) {
    return NextResponse.json({ error: 'Nieprawidłowe commentId.' }, { status: 400 });
  }
  const decision = decisionSchema.safeParse(b);
  if (!decision.success) return NextResponse.json({ error: REASON_REQUIRED }, { status: 400 });

  const admin = createServiceClient();
  const { data: comment, error } = await admin
    .from('post_comments')
    .delete()
    .eq('id', b.commentId)
    .select('user_id, content')
    .maybeSingle();
  if (error) {
    logServerError('api/admin/delete-comment', error);
    return NextResponse.json({ error: 'Nie udało się usunąć komentarza.' }, { status: 500 });
  }
  await logAdminAction(gate.userId, 'delete_comment', { type: 'comment', id: b.commentId }, decision.data);
  if (comment) {
    await recordDecision(admin, {
      ...decision.data,
      userId: comment.user_id,
      adminId: gate.userId,
      action: 'comment_removed',
      excerpt: comment.content,
    });
  }
  return NextResponse.json({ ok: true });
}
