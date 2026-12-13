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

    // ─── Liczniki globalne ────────────────────────────────────────────────
    // Wszystkie poniższe zapytania są `count: 'exact', head: true`, czyli
    // dosłownie `SELECT count(*)`. Service-role omija RLS, więc nie zależą
    // od polityk tabel. Każde odpytanie ma osobny `logServerError` — jeśli
    // tabela nie istnieje (np. brak migracji 0022_challenges.sql), po prostu
    // wpada 0 i panel się nie wywala.

    const adminsCount = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('is_admin', true);

    if (adminsCount.error) {
      logServerError('api/admin/overview:admins', adminsCount.error);
    }

    const usersCount = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true });

    if (usersCount.error) {
      logServerError('api/admin/overview:users', usersCount.error);
    }

    const postsCount = await admin
      .from(POSTS_TABLE)
      .select('id', { count: 'exact', head: true });

    if (postsCount.error) {
      logServerError('api/admin/overview:posts', postsCount.error);
    }

    const galleryCount = await admin
      .from('gallery_items')
      .select('id', { count: 'exact', head: true });

    if (galleryCount.error) {
      logServerError('api/admin/overview:gallery', galleryCount.error);
    }

    const challengesCount = await admin
      .from('challenges')
      .select('id', { count: 'exact', head: true })
      .eq('active', true);

    if (challengesCount.error) {
      logServerError('api/admin/overview:challenges', challengesCount.error);
    }

    // Otwarte zgłoszenia (PR-S2), zgrupowane po poście — admin decyduje
    // raz per post (usuń post albo odrzuć wszystkie zgłoszenia naraz).
    const reportsRes = await admin
      .from('reports')
      .select('post_id, reason, created_at, post:posts(caption, user_id)')
      .eq('status', 'open')
      .order('created_at', { ascending: false })
      .limit(200);

    if (reportsRes.error) {
      logServerError('api/admin/overview:reports', reportsRes.error);
    }

    const reportsByPost = new Map<
      string,
      {
        post_id: string;
        caption: string | null;
        author_id: string | null;
        count: number;
        reasons: string[];
        last_at: string;
      }
    >();
    for (const r of reportsRes.data ?? []) {
      const post = (Array.isArray(r.post) ? r.post[0] : r.post) as {
        caption: string | null;
        user_id: string;
      } | null;
      const entry = reportsByPost.get(r.post_id) ?? {
        post_id: r.post_id as string,
        caption: post?.caption ?? null,
        author_id: post?.user_id ?? null,
        count: 0,
        reasons: [],
        last_at: r.created_at as string,
      };
      entry.count += 1;
      if (r.reason && entry.reasons.length < 3) entry.reasons.push(r.reason);
      reportsByPost.set(r.post_id, entry);
    }
    const reports = [...reportsByPost.values()];

    const curatedRes = await admin
      .from(POSTS_TABLE)
      .select('id, caption, curated_at')
      .not('curated_at', 'is', null)
      .order('curated_at', { ascending: false })
      .limit(50);

    if (curatedRes.error) {
      logServerError('api/admin/overview:curated', curatedRes.error);
    }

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
        users: usersCount.count ?? 0,
        posts: postsCount.count ?? 0,
        gallery: galleryCount.count ?? 0,
        activeChallenges: challengesCount.count ?? 0,
      },
      search,
      reports,
      curated: curatedRes.data ?? [],
    });
  } catch (e) {
    logServerError('api/admin/overview:GET', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
