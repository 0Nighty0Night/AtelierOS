import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import type {
  CommunityAuthor,
  CommunityScores,
  CommunityWork,
  WorkStatus,
} from '@/lib/community-works';

type Admin = ReturnType<typeof createServiceClient>;

export const WORK_COLUMNS = 'id, user_id, gallery_item_id, caption, medium, status, created_at';

export interface WorkRow {
  id: string;
  user_id: string;
  gallery_item_id: string;
  caption: string;
  medium: string | null;
  status: WorkStatus;
  created_at: string;
}

const SCORE_COLUMNS =
  'work_id, rater_count, avg_anatomy, avg_pose, avg_line, avg_color, avg_light, avg_detail, total_avg';

/** Zalogowany użytkownik albo gotowa odpowiedź 401. */
export async function requireUser() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { user: null, error: NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 }) };
  }
  return { user, error: null };
}

/** Autorzy (bez zbanowanych — ich prace znikają z krytyki jak posty). */
export async function loadAuthors(admin: Admin, ids: string[]) {
  const out = new Map<string, CommunityAuthor>();
  if (ids.length === 0) return out;
  const { data } = await admin
    .from('profiles')
    .select('id, display_name, avatar_url, is_banned')
    .in('id', [...new Set(ids)]);
  for (const p of data ?? []) {
    if (p.is_banned) continue;
    out.set(p.id, { id: p.id, display_name: p.display_name, avatar_url: p.avatar_url });
  }
  return out;
}

/** Wiersze `community_works` → pełne karty: obraz z galerii, autor, średnie. */
export async function hydrateWorks(
  admin: Admin,
  rows: WorkRow[],
  viewerId: string
): Promise<CommunityWork[]> {
  if (rows.length === 0) return [];
  const ids = rows.map((r) => r.id);

  const [images, authors, scores, mine, posts] = await Promise.all([
    admin.from('gallery_items').select('id, data_url').in('id', rows.map((r) => r.gallery_item_id)),
    loadAuthors(admin, rows.map((r) => r.user_id)),
    admin.from('community_work_scores').select(SCORE_COLUMNS).in('work_id', ids),
    admin.from('community_ratings').select('work_id').eq('rater_id', viewerId).in('work_id', ids),
    admin.from('posts').select('id, community_work_id').in('community_work_id', ids),
  ]);

  const imageById = new Map((images.data ?? []).map((g) => [g.id, g.data_url as string]));
  const scoreById = new Map(
    (scores.data ?? []).map((s) => [s.work_id as string, s as CommunityScores & { rater_count: number }])
  );
  const rated = new Set((mine.data ?? []).map((r) => r.work_id as string));
  const postByWork = new Map((posts.data ?? []).map((p) => [p.community_work_id as string, p.id as string]));

  return rows.flatMap((r) => {
    const author = authors.get(r.user_id);
    if (!author) return [];
    return [
      {
        id: r.id,
        user_id: r.user_id,
        caption: r.caption,
        medium: r.medium,
        status: r.status,
        created_at: r.created_at,
        image: imageById.get(r.gallery_item_id) ?? null,
        author,
        scores: scoreById.get(r.id) ?? {
          rater_count: 0,
          avg_anatomy: null, avg_pose: null, avg_line: null,
          avg_color: null, avg_light: null, avg_detail: null, total_avg: null,
        },
        rated_by_me: rated.has(r.id),
        post_id: postByWork.get(r.id) ?? null,
      },
    ];
  });
}
