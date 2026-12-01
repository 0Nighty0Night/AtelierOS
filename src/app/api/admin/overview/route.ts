import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';

export const runtime = 'nodejs';

export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }

  try {
    const admin = createServiceClient();

    // `%` i `_` to wildcardy PostgREST — usuwamy je z inputu, żeby
    // zapytanie I LIKE nie zamieniło się w „match all".
    const q = (req.nextUrl.searchParams.get('q') ?? '')
      .replace(/[%_]/g, '')
      .trim();

    const bannedRes = await admin
      .from('profiles')
      .select('id, display_name, avatar_url, banned_at, banned_reason')
      .eq('is_banned', true)
      .order('banned_at', { ascending: false })
      .limit(100);

    if (bannedRes.error) {
      logServerError('api/admin/overview:banned', bannedRes.error);
    }

    const adminsCount = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('is_admin', true);

    const postsCount = await admin
      .from(POSTS_TABLE)
      .select('id', { count: 'exact', head: true });

    // Wyszukiwarka: tylko `display_name` (kolumna istnieje od 0001,
    // więc działa w każdej migracyjnej konfiguracji).
    let search: unknown[] = [];
    if (q.length >= 2) {
      const res = await admin
        .from('profiles')
        .select('id, display_name, avatar_url, is_admin, is_banned')
        .ilike('display_name', `%${q}%`)
        .limit(20);
      if (res.error) {
        logServerError('api/admin/overview:search', res.error);
      } else {
        search = res.data ?? [];
      }
    }

    const banned = (bannedRes.data ?? []).map((p) => ({
      id: p.id as string,
      display_name: (p.display_name as string | null) ?? null,
      avatar_url: (p.avatar_url as string | null) ?? null,
      banned_at: (p.banned_at as string | null) ?? null,
      banned_reason: (p.banned_reason as string | null) ?? null,
    }));

    return NextResponse.json({
      banned,
      stats: {
        banned: banned.length,
        admins: adminsCount.count ?? 0,
        posts: postsCount.count ?? 0,
      },
      search,
    });
  } catch (e) {
    logServerError('api/admin/overview:GET', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
