import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  GENERIC_ERROR,
  invalidInputMessage,
  logServerError,
} from '@/lib/api-errors';
import { uuidSchema } from '@/lib/schemas';

export const runtime = 'nodejs';

const POST_COLUMNS =
  'id, user_id, caption, image_data, skills_before, skills_after, mentor_header, mentor_scores, created_at, curated_at';

interface AuthorRow {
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
 * Czyta autora posta z flagami moderacji (migracja 0014). W razie braku
 * kolumn `is_admin` / `is_banned` schodzi do starszego SELECT-a — odznaka
 * przy nicku po prostu się wtedy nie pokaże (bez błędu w ogóle).
 */
async function loadAuthor(
  admin: SupabaseClient,
  userId: string
): Promise<AuthorRow> {
  const primary = await admin
    .from('profiles')
    .select('display_name, avatar_url, is_admin, is_banned')
    .eq('id', userId)
    .maybeSingle();

  if (primary.error && isMissingColumnError(primary.error.message)) {
    const legacy = await admin
      .from('profiles')
      .select('display_name, avatar_url')
      .eq('id', userId)
      .maybeSingle();
    return {
      display_name:
        (legacy.data?.display_name as string | null | undefined) ?? null,
      avatar_url:
        (legacy.data?.avatar_url as string | null | undefined) ?? null,
      is_admin: false,
      is_banned: false,
    };
  }

  return {
    display_name:
      (primary.data?.display_name as string | null | undefined) ?? null,
    avatar_url:
      (primary.data?.avatar_url as string | null | undefined) ?? null,
    is_admin: primary.data?.is_admin === true,
    is_banned: primary.data?.is_banned === true,
  };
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

  const { data: post, error } = await admin
    .from('posts')
    .select(POST_COLUMNS)
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logServerError('api/posts/[id]:GET:post', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (!post) {
    return NextResponse.json(
      { error: 'Nie ma takiego posta.' },
      { status: 404 }
    );
  }

  const author = await loadAuthor(admin, post.user_id as string);

  const { data: likes } = await admin
    .from('post_likes')
    .select('user_id')
    .eq('post_id', id);

  const { data: comments } = await admin
    .from('post_comments')
    .select('id')
    .eq('post_id', id);

  const likeRows = likes ?? [];

  return NextResponse.json({
    post: {
      ...post,
      skills_before: post.skills_before ?? [],
      skills_after: post.skills_after ?? [],
      mentor_scores: post.mentor_scores ?? null,
      like_count: likeRows.length,
      comment_count: (comments ?? []).length,
      liked_by_me: likeRows.some((l) => l.user_id === user.id),
      author: {
        id: post.user_id,
        display_name: author.display_name,
        avatar_url: author.avatar_url,
        is_admin: author.is_admin,
        is_banned: author.is_banned,
      },
    },
  });
}
