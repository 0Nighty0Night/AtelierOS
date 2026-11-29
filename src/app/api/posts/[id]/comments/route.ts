import { NextRequest, NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

interface CommentRow {
  id: string;
  post_id: string;
  user_id: string;
  content: string;
  created_at: string;
}

async function withAuthors(admin: SupabaseClient, rows: CommentRow[]) {
  const ids = Array.from(new Set(rows.map((r) => r.user_id)));
  const map: Record<
    string,
    { display_name: string | null; avatar_url: string | null }
  > = {};

  if (ids.length > 0) {
    const { data } = await admin
      .from('profiles')
      .select('id, display_name, avatar_url')
      .in('id', ids);
    for (const p of data ?? []) {
      map[p.id] = {
        display_name: (p.display_name as string | null) ?? null,
        avatar_url: (p.avatar_url as string | null) ?? null,
      };
    }
  }

  return rows.map((r) => ({
    ...r,
    author: {
      id: r.user_id,
      display_name: map[r.user_id]?.display_name ?? null,
      avatar_url: map[r.user_id]?.avatar_url ?? null,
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
  if (!id) {
    return NextResponse.json({ error: 'Brak id posta.' }, { status: 400 });
  }

  const admin = createServiceClient();
  const { data, error } = await admin
    .from('post_comments')
    .select('id, post_id, user_id, content, created_at')
    .eq('post_id', id)
    .order('created_at', { ascending: true })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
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
  if (!id) {
    return NextResponse.json({ error: 'Brak id posta.' }, { status: 400 });
  }

  const body = await req.json().catch(() => ({}));
  const content =
    typeof body?.content === 'string' ? body.content.trim() : '';

  if (content.length < 1) {
    return NextResponse.json({ error: 'Komentarz jest pusty.' }, { status: 400 });
  }
  if (content.length > 500) {
    return NextResponse.json(
      { error: 'Komentarz może mieć max 500 znaków.' },
      { status: 400 }
    );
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

  const { data: created, error } = await admin
    .from('post_comments')
    .insert({ post_id: id, user_id: user.id, content })
    .select('id, post_id, user_id, content, created_at')
    .single();

  if (error || !created) {
    return NextResponse.json(
      { error: error?.message ?? 'Nie udało się dodać komentarza.' },
      { status: 500 }
    );
  }

  if (post.user_id !== user.id) {
    await admin.from('notifications').insert({
      user_id: post.user_id,
      actor_id: user.id,
      type: 'comment',
      post_id: id,
      payload: { preview: content.slice(0, 80) },
    });
  }

  const [comment] = await withAuthors(admin, [created as CommentRow]);
  return NextResponse.json({ comment });
}
