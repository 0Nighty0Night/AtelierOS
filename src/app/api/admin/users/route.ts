import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';

export const runtime = 'nodejs';

const PAGE = 20;
const FILTERS = ['all', 'admins', 'banned', 'mentor', 'community', 'new'] as const;

/** Katalog kont: wyszukiwanie, filtry i paginacja (service-role). */
export async function GET(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  const sp = req.nextUrl.searchParams;
  // `%` i `_` to wildcardy — wycinamy, żeby ilike nie stał się „match all".
  const q = (sp.get('q') ?? '').replace(/[%_,()]/g, '').trim().slice(0, 60);
  const f = sp.get('filter') ?? 'all';
  const filter = (FILTERS as readonly string[]).includes(f) ? f : 'all';
  const page = Math.max(0, Math.min(500, Number(sp.get('page')) || 0));

  try {
    let query = createServiceClient()
      .from('profiles')
      .select(
        'id, display_name, avatar_url, is_admin, is_banned, workspace_mode, created_at',
        { count: 'exact' }
      )
      .order('created_at', { ascending: false })
      .range(page * PAGE, page * PAGE + PAGE - 1);

    if (q.length >= 2) query = query.ilike('display_name', `%${q}%`);
    if (filter === 'admins') query = query.eq('is_admin', true);
    if (filter === 'banned') query = query.eq('is_banned', true);
    if (filter === 'mentor') query = query.eq('workspace_mode', 'mentor');
    if (filter === 'community') query = query.eq('workspace_mode', 'community');
    if (filter === 'new') {
      query = query.gte('created_at', new Date(Date.now() - 7 * 864e5).toISOString());
    }

    const { data, count, error } = await query;
    if (error) {
      logServerError('api/admin/users:select', error);
      return NextResponse.json({ error: 'Błąd odczytu kont.' }, { status: 500 });
    }
    return NextResponse.json({ users: data ?? [], total: count ?? 0, pageSize: PAGE });
  } catch (e) {
    logServerError('api/admin/users:GET', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
