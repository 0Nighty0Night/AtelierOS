import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import {
  communityWorksQuerySchema,
  createCommunityWorkBodySchema,
} from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { getWorkspaceMode } from '@/lib/workspace-server';
import { escapeLikePattern } from '@/lib/like-escape';
import {
  WORK_COLUMNS,
  hydrateWorks,
  requireUser,
  type WorkRow,
} from '@/lib/community-works-server';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/**
 * Feed krytyki (plan §16.2): kursor po `created_at`, filtr medium / autora.
 * `sort=week` → Wybrane tygodnia: top 5 z 7 dni po średniej (remis: liczba ocen).
 */
export async function GET(req: Request) {
  const { user, error: authError } = await requireUser();
  if (!user) return authError;

  const url = new URL(req.url);
  const parsed = communityWorksQuerySchema.safeParse(
    Object.fromEntries(url.searchParams.entries())
  );
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }
  const { before, medium, user_id, sort, limit } = parsed.data;
  const admin = createServiceClient();

  if (sort === 'week') {
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const { data: top, error } = await admin
      .from('community_work_scores')
      .select('work_id')
      .gte('created_at', since)
      .gt('rater_count', 0)
      .order('total_avg', { ascending: false })
      .order('rater_count', { ascending: false })
      .limit(5);
    if (error) {
      logServerError('api/community/works:GET week', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }
    const order = (top ?? []).map((t) => t.work_id as string);
    if (order.length === 0) return NextResponse.json({ works: [] });
    const { data: rows } = await admin.from('community_works').select(WORK_COLUMNS).in('id', order);
    const works = await hydrateWorks(admin, (rows ?? []) as WorkRow[], user.id);
    works.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    return NextResponse.json({ works });
  }

  let query = admin
    .from('community_works')
    .select(WORK_COLUMNS)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (before) query = query.lt('created_at', before);
  if (user_id) query = query.eq('user_id', user_id);
  if (medium) query = query.ilike('medium', escapeLikePattern(medium));

  const { data, error } = await query;
  if (error) {
    logServerError('api/community/works:GET', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  const rows = (data ?? []) as WorkRow[];
  const works = await hydrateWorks(admin, rows, user.id);
  return NextResponse.json({
    works,
    nextBefore: rows.length === limit ? rows[rows.length - 1].created_at : null,
  });
}

/** Udostępnienie zdjęcia z własnej galerii do krytyki. */
export async function POST(req: Request) {
  const { user, error: authError } = await requireUser();
  if (!user) return authError;

  const admin = createServiceClient();
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  // Mentor ocenia prace Community, ale własnych do oceny ludzi nie zgłasza.
  if ((await getWorkspaceMode(admin, user.id)) !== 'community') {
    return NextResponse.json({ error: 'Zgłaszanie prac do krytyki jest dostępne w atelier Community.' }, { status: 403 });
  }

  const limit = checkRateLimit('communityWorks', user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = createCommunityWorkBodySchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }
  const { galleryItemId, caption, medium, open } = parsed.data;

  const { data: item } = await admin
    .from('gallery_items')
    .select('id, data_url')
    .eq('id', galleryItemId)
    .eq('user_id', user.id)
    .maybeSingle();
  if (!item) {
    return NextResponse.json({ error: 'Nie znaleziono zdjęcia w twojej galerii.' }, { status: 404 });
  }

  const { data: created, error } = await admin
    .from('community_works')
    .insert({
      user_id: user.id,
      gallery_item_id: galleryItemId,
      caption,
      medium,
      status: open ? 'open' : 'closed',
    })
    .select('id')
    .single();

  if (error?.code === '23505') {
    return NextResponse.json({ error: 'To zdjęcie jest już udostępnione.' }, { status: 409 });
  }
  if (error || !created) {
    logServerError('api/community/works:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  // Praca z krytyki trafia też do feedu Społeczności jako zwykły post z linkiem „Oceń”.
  // Błąd tu nie cofa pracy — zostaje w krytyce, tylko bez posta.
  const { error: postError } = await admin.from('posts').insert({
    user_id: user.id,
    image_data: item.data_url,
    caption: caption || null,
    community_work_id: created.id,
  });
  if (postError) logServerError('api/community/works:POST:post', postError);

  return NextResponse.json({ id: created.id });
}
