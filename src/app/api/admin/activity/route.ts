import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { POSTS_TABLE, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';

export const runtime = 'nodejs';

/** Dziennik działań admina + wykres rejestracji i postów z 14 dni. */
export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  try {
    const db = createServiceClient();
    const since = new Date(Date.now() - 14 * 864e5).toISOString();

    const [log, signups, posts] = await Promise.all([
      db
        .from('admin_actions')
        .select('id, admin_id, action, target_type, target_id, meta, created_at')
        .order('created_at', { ascending: false })
        .limit(60),
      db.from('profiles').select('created_at').gte('created_at', since).limit(5000),
      db.from(POSTS_TABLE).select('created_at').gte('created_at', since).limit(5000),
    ]);

    const days: string[] = [];
    for (let i = 13; i >= 0; i--) {
      days.push(new Date(Date.now() - i * 864e5).toISOString().slice(0, 10));
    }
    const bucket = (rows: { created_at: string }[] | null) => {
      const m = new Map(days.map((d) => [d, 0]));
      for (const r of rows ?? []) {
        const d = String(r.created_at).slice(0, 10);
        if (m.has(d)) m.set(d, (m.get(d) ?? 0) + 1);
      }
      return days.map((d) => ({ day: d, n: m.get(d) ?? 0 }));
    };

    const rows = log.error ? [] : (log.data ?? []);
    // Nazwy adminów i celów-użytkowników jednym zapytaniem.
    const ids = new Set<string>();
    for (const r of rows) {
      if (r.admin_id) ids.add(r.admin_id as string);
      if (r.target_type === 'user' && r.target_id) ids.add(r.target_id as string);
    }
    const names = new Map<string, string>();
    if (ids.size) {
      const p = await db.from('profiles').select('id, display_name').in('id', [...ids]);
      for (const r of p.data ?? []) names.set(r.id as string, (r.display_name as string) ?? '');
    }

    return NextResponse.json({
      log: rows.map((r) => ({
        ...r,
        admin_name: names.get(r.admin_id as string) ?? null,
        target_name: r.target_type === 'user' ? (names.get(r.target_id as string) ?? null) : null,
      })),
      logMissing: !!log.error,
      signups: bucket(signups.data),
      posts: bucket(posts.data),
    });
  } catch (e) {
    logServerError('api/admin/activity:GET', e);
    return NextResponse.json({ error: 'Błąd serwera' }, { status: 500 });
  }
}
