import { notifyUserPush } from '@/lib/push';
import { NextRequest, NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  GENERIC_ERROR,
  INVALID_INPUT,
  invalidInputMessage,
  logServerError,
} from '@/lib/api-errors';
import { commentBodySchema, uuidSchema } from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

interface CommentRow {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
}

interface AuthorInfo {
  display_name: string | null;
  avatar_url: string | null;
  is_admin: boolean;
  is_banned: boolean;
}

function isMissingColumnError(message: string): boolean {
  return (
    /Could not find the '?[\w]+'? column/i.test(message) ||
    /column .* does not exist/i.test(message) ||
    /column `?[\w]+`? of relation/i.test(message) ||
    (message.includes('column') && message.includes('schema cache'))
  );
}

/**
 * Doładowuje autorów komentarzy. Flagami moderacji (migracja 0014) — bez
 * nich w komentarzach nie byłoby odznaki „Admin"/„Ban". Gdy migracja nie
 * została uruchomiona, błąd braku kolumny jest wyłapywany i schodzimy do
 * starszego SELECT-a (flagi `false`, odznaka po prostu się nie pojawia).
 */
async function withAuthors(admin: SupabaseClient, rows: CommentRow[]) {
  const ids = Array.from(new Set(rows.map((r) => r.user_id)));
  const map: Record<string, AuthorInfo> = {};

  if (ids.length > 0) {
    const primary = await admin
      .from('profiles')
      .select('id, display_name, avatar_url, is_admin, is_banned')
      .in('id', ids);

    let profileRows: Array<{
      id: string;
      display_name: string | null;
      avatar_url: string | null;
      is_admin?: boolean;
      is_banned?: boolean;
    }> = [];

    if (primary.error && isMissingColumnError(primary.error.message)) {
      const legacy = await admin
        .from('profiles')
        .select('id, display_name, avatar_url')
        .in('id', ids);
      profileRows = legacy.data ?? [];
    } else {
      profileRows = primary.data ?? [];
    }

    for (const p of profileRows) {
      map[p.id] = {
        display_name: p.display_name ?? null,
        avatar_url: p.avatar_url ?? null,
        is_admin: p.is_admin === true,
        is_banned: p.is_banned === true,
      };
    }
  }

  return rows.map((r) => ({
    ...r,
    author: {
      id: r.user_id,
      display_name: map[r.user_id]?.display_name ?? null,
      avatar_url: map[r.user_id]?.avatar_url ?? null,
      is_admin: map[r.user_id]?.is_admin ?? false,
      is_banned: map[r.user_id]?.is_banned ?? false,
    },
  }));
}

export async function GET(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id || !uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: invalidInputMessage('id') },
      { status: 400 }
    );
  }

  const admin = createServiceClient();
  const { data, error } = await admin
    .from('post_comments')
    .select('id, post_id, user_id, content, created_at')
    .eq('post_id', id)
    .order('created_at', { ascending: true })
    .limit(200);

  if (error) {
    logServerError('api/posts/[id]/comments:GET', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  const comments = await withAuthors(admin, (data ?? []) as CommentRow[]);
  return NextResponse.json({ comments });
}

export async function POST(
  req: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const { id } = await ctx.params;
  if (!id || !uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: invalidInputMessage('id') },
      { status: 400 }
    );
  }

  const admin = createServiceClient();

  // Ten endpoint pisze przez `service_role`, więc trigger `enforce_not_banned`
  // (migracja 0020) go NIE łapie — auth.uid() jest NULL w kontekście triggera.
  // Ban-check musi iść tutaj, PRZED rate-limitem i insertem: zbanowany nie
  // powinien zużywać slotu ani docierać do zapisu.
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  const limitResult = checkRateLimit('comments', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const rawBody = await readJson(req);
  const parsed = commentBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }

  const content = parsed.data.content;

  const { data: post, error: postError } = await admin
    .from('posts')
    .select('id, user_id')
    .eq('id', id)
    .maybeSingle();

  if (postError) {
    logServerError('api/posts/[id]/comments:POST:post', postError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  if (!post) {
    return NextResponse.json(
      { error: 'Nie ma takiego posta.' },
      { status: 404 }
    );
  }

  const { data: created, error: insertError } = await admin
    .from('post_comments')
    .insert({ post_id: id, user_id: user.id, content })
    .select('id, post_id, user_id, content, created_at')
    .single();

  if (insertError || !created) {
    logServerError('api/posts/[id]/comments:POST:insert', insertError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  if (post.user_id !== user.id) {
    await admin.from('notifications').insert({
      user_id: post.user_id,
      actor_id: user.id,
      type: 'comment',
      post_id: id,
      payload: { preview: content.slice(0, 80) },
    });
    await notifyUserPush(admin, post.user_id);
  }

  const [comment] = await withAuthors(admin, [created as CommentRow]);
  return NextResponse.json({ comment });
}
