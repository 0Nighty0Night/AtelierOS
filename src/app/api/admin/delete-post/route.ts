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

  const body = ((await readJson(req)) ?? {}) as { postId?: string };
  if (!isUuid(body.postId)) {
    return NextResponse.json(
      { error: 'Nieprawidłowe postId.' },
      { status: 400 }
    );
  }

  const decision = decisionSchema.safeParse(body);
  if (!decision.success) return NextResponse.json({ error: REASON_REQUIRED }, { status: 400 });

  try {
    const admin = createServiceClient();
    const { data: post, error } = await admin
      .from(POSTS_TABLE)
      .delete()
      .eq('id', body.postId)
      .select('user_id, caption')
      .maybeSingle();

    if (error) {
      logServerError('api/admin/delete-post:delete', error);
      return NextResponse.json(
        { error: 'Nie udało się usunąć posta.' },
        { status: 500 }
      );
    }
    await logAdminAction(gate.userId, 'delete_post', { type: 'post', id: body.postId }, decision.data);
    if (post) {
      await recordDecision(admin, {
        ...decision.data,
        userId: post.user_id,
        adminId: gate.userId,
        action: 'post_removed',
        excerpt: post.caption,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/admin/delete-post:POST', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
