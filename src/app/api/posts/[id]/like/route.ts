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
import { bannedResponseIfBanned } from '@/lib/ban-check';

export const runtime = 'nodejs';

const UNIQUE_VIOLATION = '23505';

export async function POST(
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

  // Zbanowany nie lajkuje / nie zaprasza — przed rate-limitem, jak w comments.
  const banned = await bannedResponseIfBanned(createServiceClient(), user.id);
  if (banned) return banned;

  const limitResult = checkRateLimit('likes', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const { id } = await ctx.params;
  if (!id || !uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: invalidInputMessage('id') },
      { status: 400 }
    );
  }

  const admin = createServiceClient();

  const { data: post, error: postError } = await admin
    .from('posts')
    .select('id, user_id')
    .eq('id', id)
    .maybeSingle();

  if (postError) {
    logServerError('api/posts/[id]/like:POST', postError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  if (!post) {
    return NextResponse.json(
      { error: 'Nie ma takiego posta.' },
      { status: 404 }
    );
  }

  const { data: existing, error: existingError } = await admin
    .from('post_likes')
    .select('post_id')
    .eq('post_id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (existingError) {
    logServerError('api/posts/[id]/like:POST', existingError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  let liked: boolean;

  if (existing) {
    const { error } = await admin
      .from('post_likes')
      .delete()
      .eq('post_id', id)
      .eq('user_id', user.id);

    if (error) {
      logServerError('api/posts/[id]/like:POST:delete', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    // Withdrawn like = withdrawn notification.
    if (post.user_id !== user.id) {
      const { error: notifError } = await admin
        .from('notifications')
        .delete()
        .eq('user_id', post.user_id)
        .eq('actor_id', user.id)
        .eq('type', 'like')
        .eq('post_id', id);

      if (notifError) {
        // The like was already removed — a stale notification is cosmetic.
        logServerError(
          'api/posts/[id]/like:POST:notif-delete',
          notifError
        );
      }
    }

    liked = false;
  } else {
    const { error } = await admin
      .from('post_likes')
      .insert({ post_id: id, user_id: user.id });

    // A double-click can land two inserts; the second one trips the unique
    // constraint. That is a benign race — treat it as "already liked" instead
    // of surfacing a 500 to the user.
    const code = (error as { code?: string } | null)?.code;
    const race = !!error && code === UNIQUE_VIOLATION;

    if (error && !race) {
      logServerError('api/posts/[id]/like:POST:insert', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    if (!error && post.user_id !== user.id) {
      const { error: notifError } = await admin
        .from('notifications')
        .insert({
          user_id: post.user_id,
          actor_id: user.id,
          type: 'like',
          post_id: id,
        });

      if (notifError) {
        // Notification failure must not roll back a successful like.
        logServerError(
          'api/posts/[id]/like:POST:notif-insert',
          notifError
        );
      }
    }

    liked = true;
  }

  const { count, error: countError } = await admin
    .from('post_likes')
    .select('post_id', { count: 'exact', head: true })
    .eq('post_id', id);

  if (countError) {
    logServerError('api/posts/[id]/like:POST:count', countError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  return NextResponse.json({ liked, count: count ?? 0 });
}
