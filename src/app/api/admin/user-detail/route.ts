import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, isUuid, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';

export const runtime = 'nodejs';

/** Kartoteka jednego konta: liczniki aktywności, historia banów, notatki. */
export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  const id = req.nextUrl.searchParams.get('id');
  if (!isUuid(id)) {
    return NextResponse.json({ error: 'Nieprawidłowe id.' }, { status: 400 });
  }

  try {
    const db = createServiceClient();
    const count = async (table: string, col: string) => {
      const r = await db
        .from(table)
        .select('id', { count: 'exact', head: true })
        .eq(col, id);
      return r.error ? 0 : (r.count ?? 0);
    };

    const [profile, posts, comments, gallery, bans, notes, reportsAgainst] =
      await Promise.all([
        db
          .from('profiles')
          .select(
            'id, display_name, avatar_url, bio, is_admin, is_banned, banned_at, banned_reason, workspace_mode, streak_count, created_at'
          )
          .eq('id', id)
          .maybeSingle(),
        count(POSTS_TABLE, 'user_id'),
        count('post_comments', 'user_id'),
        count('gallery_items', 'user_id'),
        db
          .from('bans')
          .select('reason, created_at, lifted_at')
          .eq('user_id', id)
          .order('created_at', { ascending: false })
          .limit(10),
        db
          .from('admin_notes')
          .select('id, body, created_at')
          .eq('user_id', id)
          .order('created_at', { ascending: false })
          .limit(30),
        // Zgłoszenia na posty tego autora (przez osadzoną relację).
        db
          .from('reports')
          .select('id, post:posts!inner(user_id)', { count: 'exact', head: true })
          .eq('post.user_id', id),
      ]);

    if (!profile.data) {
      return NextResponse.json({ error: 'Brak profilu.' }, { status: 404 });
    }
    return NextResponse.json({
      profile: profile.data,
      counts: {
        posts,
        comments,
        gallery,
        reportsAgainst: reportsAgainst.error ? 0 : (reportsAgainst.count ?? 0),
      },
      bans: bans.data ?? [],
      // brak tabeli (migracja 0043 niezałożona) → pusta lista, nie błąd
      notes: notes.error ? [] : (notes.data ?? []),
    });
  } catch (e) {
    logServerError('api/admin/user-detail:GET', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
