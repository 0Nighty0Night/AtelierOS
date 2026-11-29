import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';

export const runtime = 'nodejs';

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

  const { id } = await ctx.params;
  if (!id) {
    return NextResponse.json({ error: 'Brak id posta.' }, { status: 400 });
  }

  const admin = createServiceClient();

  const { data: post } = await admin
    .from('posts')
    .select('id, user_id')
    .eq('id', id)
    .maybeSingle();

  if (!post) {
    return NextResponse.json({ error: 'Nie ma takiego posta.' }, { status: 404 });
  }

  const { data: existing } = await admin
    .from('post_likes')
    .select('post_id')
    .eq('post_id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  let liked: boolean;

  if (existing) {
    await admin
      .from('post_likes')
      .delete()
      .eq('post_id', id)
      .eq('user_id', user.id);
    // Wycofane polubienie = wycofane powiadomienie.
    if (post.user_id !== user.id) {
      await admin
        .from('notifications')
        .delete()
        .eq('user_id', post.user_id)
        .eq('actor_id', user.id)
        .eq('type', 'like')
        .eq('post_id', id);
    }
    liked = false;
  } else {
    await admin
      .from('post_likes')
      .insert({ post_id: id, user_id: user.id });

    if (post.user_id !== user.id) {
      await admin.from('notifications').insert({
        user_id: post.user_id,
        actor_id: user.id,
        type: 'like',
        post_id: id,
      });
    }
    liked = true;
  }

  const { count } = await admin
    .from('post_likes')
    .select('post_id', { count: 'exact', head: true })
    .eq('post_id', id);

  return NextResponse.json({ liked, count: count ?? 0 });
}
