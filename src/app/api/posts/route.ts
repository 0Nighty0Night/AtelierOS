import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { createPostBodySchema, postsQuerySchema } from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { getWorkspaceMode } from '@/lib/workspace-server';
import { IMAGE_BODY_LIMIT, readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const POST_COLUMNS =
  'id, user_id, caption, image_data, skills_before, skills_after, mentor_header, mentor_scores, created_at, curated_at, community_work_id';

interface AuthorRow {
  display_name: string | null;
  avatar_url: string | null;
  is_admin: boolean;
  is_banned: boolean;
}

/**
 * PostgREST/Postgres sygnalizuje brak kolumny na kilka sposobów — wszystkie
 * kończą się tym samym komunikatem nadrzędnym. Rozpoznajemy je po treści,
 * żeby móc bezpiecznie schodzić do starszego SELECT-a (baza bez migracji
 * 0014 — kolumny `is_admin` / `is_banned` jeszcze nie istnieją).
 */
function isMissingColumnError(message: string): boolean {
  return (
    /Could not find the '?[\w]+'? column/i.test(message) ||
    /column .* does not exist/i.test(message) ||
    /column `?[\w]+`? of relation/i.test(message) ||
    (message.includes('column') && message.includes('schema cache'))
  );
}

async function loadAuthors(
  admin: ReturnType<typeof createServiceClient>,
  authorIds: string[]
): Promise<Record<string, AuthorRow>> {
  const out: Record<string, AuthorRow> = {};
  if (authorIds.length === 0) return out;

  // Ścieżka główna: z flagami moderacji (0014).
  const primary = await admin
    .from('profiles')
    .select('id, display_name, avatar_url, is_admin, is_banned')
    .in('id', authorIds);

  const rows: Array<{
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
      .in('id', authorIds);
    if (legacy.data) rows.push(...legacy.data);
  } else if (primary.data) {
    rows.push(...primary.data);
  }

  for (const p of rows) {
    out[p.id] = {
      display_name: p.display_name ?? null,
      avatar_url: p.avatar_url ?? null,
      is_admin: p.is_admin === true,
      is_banned: p.is_banned === true,
    };
  }
  return out;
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
  const parsedQuery = postsQuerySchema.safeParse({
    user_id: url.searchParams.get('user_id') ?? undefined,
    mine: url.searchParams.get('mine') ?? undefined,
    sort: url.searchParams.get('sort') ?? undefined,
    limit: url.searchParams.get('limit') ?? undefined,
    offset: url.searchParams.get('offset') ?? undefined,
    before: url.searchParams.get('before') ?? undefined,
  });
  if (!parsedQuery.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }

  const { user_id, mine, sort, limit, offset, before } = parsedQuery.data;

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

  if (mine === '1') query = query.eq('user_id', user.id);
  else if (user_id) query = query.eq('user_id', user_id);

  if (before && sort === 'new') {
    query = query.lt('created_at', before);
  }

  const { data: posts, error } = await query;
  if (error) {
    logServerError('api/posts:GET:list', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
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

  // Bez `email` — publiczny feed nie może wyprowadzać pseudonimów z adresów.
  // Flagi moderacji (`is_admin`, `is_banned`) są publiczne — sterują jedynie
  // odznaką przy nicku.
  const authorsById = await loadAuthors(admin, authorIds);

  const enriched = rows.map((p) => ({
    ...p,
    like_count: likeCounts.get(p.id as string) ?? 0,
    comment_count: commentCounts.get(p.id as string) ?? 0,
    liked_by_me: likedByMe.has(p.id as string),
    author: {
      id: p.user_id,
      display_name: authorsById[p.user_id as string]?.display_name ?? null,
      avatar_url: authorsById[p.user_id as string]?.avatar_url ?? null,
      is_admin: authorsById[p.user_id as string]?.is_admin ?? false,
      is_banned: authorsById[p.user_id as string]?.is_banned ?? false,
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

/**
 * `POST /api/posts` — publikacja pracy w feedzie (PR-S3).
 *
 * Zastępuje bezpośredni INSERT z klienta (`createPost`), który omijał
 * rate-limit `posts` (20/h) i nie miał limitu rozmiaru obrazu ani podpisu.
 * Kolejność jak w `/api/gallery`: ban-check → rate-limit → zod → insert;
 * `user_id` zawsze z sesji, nigdy z body.
 */
export async function POST(req: Request) {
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

  const limitResult = checkRateLimit('posts', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const parsed = createPostBodySchema.safeParse(
    await readJson(req, IMAGE_BODY_LIMIT)
  );
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }

  const body = parsed.data;

  // Community: post jest też pracą do oceny (galeria → community_works),
  // bo tu oceny dają ludzie, nie mentor. Błąd tej części nie blokuje posta.
  let communityWorkId: string | null = null;
  if ((await getWorkspaceMode(admin, user.id)) === 'community') {
    const { data: item } = await admin
      .from('gallery_items')
      .insert({ user_id: user.id, name: (body.caption || 'Post').slice(0, 80), data_url: body.imageDataUrl })
      .select('id')
      .single();
    if (item) {
      const { data: work, error: workError } = await admin
        .from('community_works')
        .insert({ user_id: user.id, gallery_item_id: item.id, caption: (body.caption || '').slice(0, 2000) })
        .select('id')
        .single();
      if (workError) logServerError('api/posts:POST:work', workError);
      communityWorkId = work?.id ?? null;
    }
  }

  const { data: created, error } = await admin
    .from('posts')
    .insert({
      community_work_id: communityWorkId,
      user_id: user.id,
      image_data: body.imageDataUrl,
      caption: body.caption || null,
      mentor_header: body.mentorHeader ?? null,
      mentor_scores: body.mentorScores ?? null,
      skills_before: body.skillsBefore,
      skills_after: body.skillsAfter,
    })
    .select(POST_COLUMNS)
    .single();

  if (error || !created) {
    logServerError('api/posts:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  return NextResponse.json({ post: created }, { status: 201 });
}
