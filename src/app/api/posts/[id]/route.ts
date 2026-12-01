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

export const runtime = 'nodejs';

const POST_COLUMNS =
  'id, user_id, caption, image_data, skills_before, skills_after, mentor_header, mentor_scores, created_at';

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

  const { data: author } = await admin
    .from('profiles')
    .select('id, display_name, avatar_url')
    .eq('id', post.user_id)
    .maybeSingle();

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
        display_name: (author?.display_name as string | null) ?? null,
        avatar_url: (author?.avatar_url as string | null) ?? null,
      },
    },
  });
}
