import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const LEVELS = ['info', 'success', 'warning'];

export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  const { data, error } = await createServiceClient()
    .from('site_announcements')
    .select('id, message, level, active, ends_at, created_at')
    .order('created_at', { ascending: false })
    .limit(30);
  // brak tabeli → pusta lista; panel pokaże podpowiedź o migracji
  return NextResponse.json({ items: error ? [] : (data ?? []), missing: !!error });
}

/**
 * Jedna trasa, trzy działania:
 *  - `{message, level?, hours?}` — nowe ogłoszenie,
 *  - `{id, active}` — włącz/wyłącz,
 *  - `{id, remove:true}` — usuń.
 */
export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  const b = ((await readJson(req)) ?? {}) as {
    message?: string;
    level?: string;
    hours?: number;
    id?: string;
    active?: boolean;
    remove?: boolean;
  };
  const db = createServiceClient();

  try {
    if (b.id !== undefined) {
      if (!isUuid(b.id)) {
        return NextResponse.json({ error: 'Nieprawidłowe id.' }, { status: 400 });
      }
      const { error } = b.remove
        ? await db.from('site_announcements').delete().eq('id', b.id)
        : await db
            .from('site_announcements')
            .update({ active: b.active === true })
            .eq('id', b.id);
      if (error) throw error;
      await logAdminAction(
        gate.userId,
        b.remove ? 'announcement_delete' : 'announcement_toggle',
        { type: 'announcement', id: b.id }
      );
      return NextResponse.json({ ok: true });
    }

    const message = typeof b.message === 'string' ? b.message.trim().slice(0, 280) : '';
    if (!message) {
      return NextResponse.json({ error: 'Pusta treść.' }, { status: 400 });
    }
    const level = LEVELS.includes(b.level ?? '') ? b.level : 'info';
    const hours = Number(b.hours);
    const ends_at =
      Number.isFinite(hours) && hours > 0
        ? new Date(Date.now() + Math.min(hours, 24 * 90) * 36e5).toISOString()
        : null;
    const { error } = await db
      .from('site_announcements')
      .insert({ message, level, ends_at, created_by: gate.userId });
    if (error) throw error;
    await logAdminAction(gate.userId, 'announcement_create', { type: 'announcement' }, { message });
    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/admin/announcements:POST', e);
    return NextResponse.json(
      { error: 'Nie udało się zapisać (czy migracja 0043 jest zastosowana?).' },
      { status: 500 }
    );
  }
}
