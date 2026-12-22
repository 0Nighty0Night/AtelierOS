import { notifyUserPush } from '@/lib/push';
import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import {
  GENERIC_ERROR,
  invalidInputMessage,
  logServerError,
} from '@/lib/api-errors';
import { uuidSchema } from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { groupReactions, isReactionKind } from '@/lib/reactions';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const UNIQUE_VIOLATION = '23505';
const FK_VIOLATION = '23503';

/**
 * POST /api/posts/[id]/react — przełącza pieczątkę (backlog #12).
 * Body `{ kind: 'spark' | 'leaf' | 'pen' }`. Zwraca stan wszystkich
 * pieczątek posta, żeby klient zsynchronizował liczniki po optymistycznym
 * przełączeniu.
 */
export async function POST(
  req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const admin = createServiceClient();
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  // Ten sam budżet co serduszko — to też szybki „tap”.
  const limitResult = checkRateLimit('likes', user.id);
  if (!limitResult.ok) return rateLimitResponse(limitResult);

  const { id } = await ctx.params;
  const body = (await readJson(req)) as { kind?: unknown } | null;
  if (!uuidSchema.safeParse(id).success || !isReactionKind(body?.kind)) {
    return NextResponse.json(
      { error: invalidInputMessage('kind') },
      { status: 400 }
    );
  }
  const kind = body.kind;

  const { data: removed, error: deleteError } = await admin
    .from('post_reactions')
    .delete()
    .eq('post_id', id)
    .eq('user_id', user.id)
    .eq('kind', kind)
    .select('kind');

  if (deleteError) {
    logServerError('api/posts/[id]/react:delete', deleteError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  if (!removed || removed.length === 0) {
    const { error } = await admin
      .from('post_reactions')
      .insert({ post_id: id, user_id: user.id, kind });
    const code = (error as { code?: string } | null)?.code;
    if (code === FK_VIOLATION) {
      return NextResponse.json({ error: 'Nie ma takiego posta.' }, { status: 404 });
    }
    // Podwójne kliknięcie = dwa inserty; drugi to niegroźny wyścig.
    if (error && code !== UNIQUE_VIOLATION) {
      logServerError('api/posts/[id]/react:insert', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }
    if (!error) {
      const { data: owner } = await admin.from('posts').select('user_id').eq('id', id).maybeSingle();
      if (owner && owner.user_id !== user.id) await notifyUserPush(admin, owner.user_id as string);
    }
  }

  const { data: rows, error: listError } = await admin
    .from('post_reactions')
    .select('post_id, user_id, kind')
    .eq('post_id', id);

  if (listError) {
    logServerError('api/posts/[id]/react:list', listError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  const state = groupReactions(rows ?? [], user.id).get(id);
  return NextResponse.json({
    counts: state?.counts ?? { spark: 0, leaf: 0, pen: 0 },
    mine: state?.mine ?? [],
  });
}
