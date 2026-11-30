import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';

export const runtime = 'nodejs';

const POST_COLUMNS =
  'id, user_id, caption, image_data, skills_before, skills_after, mentor_header, mentor_scores, created_at';

type FeedSort = 'new' | 'hot' | 'random';

interface AuthorRow {
  display_name: string | null;
  avatar_url: string | null;
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export async function GET(req: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const url = new URL(req.url);
  const userIdParam = url.searchParams.get('user_id');
  const mineParam = url.searchParams.get('mine');
  const sortParam = (url.searchParams.get('sort') ?? 'new') as FeedSort;
  const sort: FeedSort =
    sortParam === 'hot' || sortParam === 'random' ? sortParam : 'new';

  const rawLimit = Number(url.searchParams.get('limit') ?? '40');
  const limit =
    Number.isFinite(rawLimit) && rawLimit > 0
      ? Math.min(100, Math.floor(rawLimit))
      : 40;

  // Cursor paginacji — ISO timestamp ostatniego posta z poprzedniej strony.
  // Ma sens wyłącznie dla sortowania chronologicznego ("new").
  const before = url.searchParams.get('before');

  // Offset paginacji — używany dla "hot". Ranking score się zmienia w czasie,
  // więc stronicujemy po pozycji w aktualnym posortowanym oknie; klient
  // dedupuje po `id` na wypadek przesunięcia.
  const rawOffset = Number(url.searchParams.get('offset') ?? '0');
  const offset =
    Number.isFinite(rawOffset) && rawOffset > 0 ? Math.floor(rawOffset) : 0;

  const admin = createServiceClient();

  // Dla "hot" okno pool musi pokryć offset + limit (z zapasem), żeby sort
  // widział kandydatów poza już zwróconymi stronami. Sufit = 500, żeby koszt
  // pozostał przewidywalny — po jego przekroczeniu zwracamy pusty `next_cursor`.
  const poolSize =
    sort === 'hot'
      ? Math.min(500, Math.max(offset + limit * 4, 60))
      : sort === 'random'
      ? Math.min(300, Math.max(limit * 6, 60))
      : limit;

  let query = admin
    .from('posts')
    .select(POST_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(poolSize);

  if (mineParam === '1') query = query.eq('user_id', user.id);
  else if (userIdParam) query = query.eq('user_id', userIdParam);

  if (before && sort === 'new') {
    query = query.lt('created_at', before);
  }

  const { data: posts, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = posts ?? [];
  const postIds = rows.map((p) => p.id as string);

  const likeCounts = new Map<string, number>();
  const recentLikeCounts = new Map<string, number>();
  const likedByMe = new Set<string>();
  const commentCounts = new Map<string, number>();

  if (postIds.length > 0) {
    const weekAgo = new Date(
      Date.now() - 7 * 24 * 60 * 60 * 1000
    ).toISOString();

    const { data: likes } = await admin
      .from('post_likes')
      .select('post_id, user_id, created_at')
      .in('post_id', postIds);

    for (const like of likes ?? []) {
      const pid = like.post_id as string;
      likeCounts.set(pid, (likeCounts.get(pid) ?? 0) + 1);
      if (like.user_id === user.id) likedByMe.add(pid);
      if ((like.created_at as string) >= weekAgo) {
        recentLikeCounts.set(pid, (recentLikeCounts.get(pid) ?? 0) + 1);
      }
    }

    const { data: comments } = await admin
      .from('post_comments')
      .select('post_id')
      .in('post_id', postIds);

    for (const comment of comments ?? []) {
      const pid = comment.post_id as string;
      commentCounts.set(pid, (commentCounts.get(pid) ?? 0) + 1);
    }
  }

  const authorIds = Array.from(new Set(rows.map((p) => p.user_id as string)));
  const authorsById: Record<string, AuthorRow> = {};

  if (authorIds.length > 0) {
    // Bez `email` — publiczny feed nie może wyprowadzać pseudonimów z adresów.
    const { data: profiles } = await admin
      .from('profiles')
      .select('id, display_name, avatar_url')
      .in('id', authorIds);

    for (const p of profiles ?? []) {
      authorsById[p.id] = {
        display_name: (p.display_name as string | null) ?? null,
        avatar_url: (p.avatar_url as string | null) ?? null,
      };
    }
  }

  const enriched = rows.map((p) => ({
    ...p,
    like_count: likeCounts.get(p.id as string) ?? 0,
    comment_count: commentCounts.get(p.id as string) ?? 0,
    liked_by_me: likedByMe.has(p.id as string),
    author: {
      id: p.user_id,
      display_name: authorsById[p.user_id as string]?.display_name ?? null,
      avatar_url: authorsById[p.user_id as string]?.avatar_url ?? null,
    },
  }));

  let ordered = enriched;

  if (sort === 'hot') {
    const score = (id: string) =>
      (recentLikeCounts.get(id) ?? 0) * 3 + (commentCounts.get(id) ?? 0) * 2;
    ordered = [...enriched].sort((a, b) => {
      const diff = score(b.id as string) - score(a.id as string);
      if (diff !== 0) return diff;
      return (
        new Date(b.created_at as string).getTime() -
        new Date(a.created_at as string).getTime()
      );
    });
  } else if (sort === 'random') {
    ordered = shuffle(enriched);
  }

  const page = ordered.slice(offset, offset + limit);

  let next_cursor: string | null = null;
  if (page.length === limit) {
    if (sort === 'new') {
      next_cursor = page[page.length - 1].created_at as string;
    } else if (sort === 'hot') {
      // Dla "hot" kursor to kolejny offset — klient odeśle go jako `?offset=`.
      next_cursor = String(offset + limit);
    }
  }

  return NextResponse.json({ posts: page, next_cursor });
}
