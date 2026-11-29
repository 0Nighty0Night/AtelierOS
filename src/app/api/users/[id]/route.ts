import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { Skill } from '@/lib/types';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import {
  GENERIC_ERROR,
  invalidInputMessage,
  logServerError,
} from '@/lib/api-errors';
import { uuidSchema } from '@/lib/schemas';

export const runtime = 'nodejs';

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

  // Deliberately do NOT select `email` — a public profile must never leak it.
  const { data: profile, error } = await admin
    .from('profiles')
    .select(
      'id, display_name, bio, avatar_url, banner_url, skills, streak_count, streak_last_date'
    )
    .eq('id', id)
    .maybeSingle();

  if (error) {
    logServerError('api/users/[id]:GET', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  if (!profile) {
    return NextResponse.json(
      { error: 'Nie znaleziono profilu.' },
      { status: 404 }
    );
  }

  const { data: posts, error: postsError } = await admin
    .from('posts')
    .select(
      'id, user_id, caption, image_data, skills_before, skills_after, mentor_header, mentor_scores, created_at'
    )
    .eq('user_id', id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (postsError) {
    // Silently returning "no posts" here would be a lie; fail loudly instead.
    logServerError('api/users/[id]:GET:posts', postsError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  const rows = posts ?? [];
  const postIds = rows.map((p) => p.id as string);

  const likeCounts = new Map<string, number>();
  const commentCounts = new Map<string, number>();
  const likedByMe = new Set<string>();

  if (postIds.length > 0) {
    // Likes/comments are enrichment: on failure we still return the profile
    // with zeroed counters rather than failing the whole request.
    const { data: likes, error: likesError } = await admin
      .from('post_likes')
      .select('post_id, user_id')
      .in('post_id', postIds);

    if (likesError) {
      logServerError('api/users/[id]:GET:likes', likesError);
    } else {
      for (const like of likes ?? []) {
        const pid = like.post_id as string;
        likeCounts.set(pid, (likeCounts.get(pid) ?? 0) + 1);
        if (like.user_id === user.id) likedByMe.add(pid);
      }
    }

    const { data: comments, error: commentsError } = await admin
      .from('post_comments')
      .select('post_id')
      .in('post_id', postIds);

    if (commentsError) {
      logServerError('api/users/[id]:GET:comments', commentsError);
    } else {
      for (const comment of comments ?? []) {
        const pid = comment.post_id as string;
        commentCounts.set(pid, (commentCounts.get(pid) ?? 0) + 1);
      }
    }
  }

  const displayName = (profile.display_name as string | null) ?? null;

  const skills =
    Array.isArray(profile.skills) && profile.skills.length
      ? (profile.skills as Skill[])
      : DEFAULT_SKILLS;

  return NextResponse.json({
    profile: {
      id: profile.id,
      display_name: displayName,
      bio: profile.bio ?? null,
      avatar_url: profile.avatar_url ?? null,
      banner_url: profile.banner_url ?? null,
      skills,
      streak_count: profile.streak_count ?? 0,
      streak_last_date: profile.streak_last_date ?? '',
    },
    posts: rows.map((p) => ({
      ...p,
      like_count: likeCounts.get(p.id as string) ?? 0,
      comment_count: commentCounts.get(p.id as string) ?? 0,
      liked_by_me: likedByMe.has(p.id as string),
      author: {
        id: profile.id,
        display_name: displayName,
        avatar_url: profile.avatar_url ?? null,
      },
    })),
  });
}
