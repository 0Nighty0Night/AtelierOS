import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/** Podbija post do „Wybranych" (`curated: true`) albo zdejmuje wyróżnienie. */
export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  const body = ((await readJson(req)) ?? {}) as {
    postId?: string;
    curated?: boolean;
  };
  if (!isUuid(body.postId) || typeof body.curated !== 'boolean') {
    return NextResponse.json(
      { error: 'Nieprawidłowe dane wejściowe.' },
      { status: 400 }
    );
  }

  const { error } = await createServiceClient()
    .from(POSTS_TABLE)
    .update(
      body.curated
        ? { curated_at: new Date().toISOString(), curated_by: gate.userId }
        : { curated_at: null, curated_by: null }
    )
    .eq('id', body.postId);

  if (error) {
    logServerError('api/admin/curate:update', error);
    return NextResponse.json(
      { error: 'Nie udało się zmienić wyróżnienia.' },
      { status: 500 }
    );
  }
  await logAdminAction(gate.userId, body.curated ? 'curate' : 'uncurate', { type: 'post', id: body.postId });
  return NextResponse.json({ ok: true });
}
