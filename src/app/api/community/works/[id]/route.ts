import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { uuidSchema } from '@/lib/schemas';
import {
  WORK_COLUMNS,
  hydrateWorks,
  loadAuthors,
  requireUser,
  type WorkRow,
} from '@/lib/community-works-server';
import type { CommunityWorkDetail } from '@/lib/community-works';

export const runtime = 'nodejs';

/**
 * Praca + średnie + oceniający + krytyka (plan §16.2). Pojedyncze liczby
 * oceniających nie wychodzą — tylko średnie i teksty, żeby nikt nie
 * „polował” na niską ocenę.
 */
export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { user, error: authError } = await requireUser();
  if (!user) return authError;
  const { id } = await ctx.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });
  }

  const admin = createServiceClient();
  const { data: row } = await admin.from('community_works').select(WORK_COLUMNS).eq('id', id).maybeSingle();
  const [work] = row ? await hydrateWorks(admin, [row as WorkRow], user.id) : [];
  if (!work) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  const { data: ratings } = await admin
    .from('community_ratings')
    .select('rater_id, strengths, to_consider, created_at')
    .eq('work_id', id)
    .order('created_at', { ascending: true });
  const raters = await loadAuthors(admin, (ratings ?? []).map((r) => r.rater_id));

  const detail: CommunityWorkDetail = {
    ...work,
    raters: (ratings ?? []).flatMap((r) => raters.get(r.rater_id) ?? []),
    critiques: (ratings ?? []).flatMap((r) => {
      const rater = raters.get(r.rater_id);
      if (!rater || (!r.strengths && !r.to_consider)) return [];
      return [{ rater, strengths: r.strengths, to_consider: r.to_consider, created_at: r.created_at }];
    }),
  };
  return NextResponse.json({ work: detail });
}
