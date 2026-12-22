import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, logAdminAction, requireAdmin } from '@/lib/admin-server';
import { logServerError } from '@/lib/api-errors';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/** Notatki moderatorskie o koncie: dodaj `{userId, body}` lub usuń `{noteId, remove:true}`. */
export async function POST(req: NextRequest) {
  const gate = await requireAdmin();
  if (!gate.ok) {
    return NextResponse.json({ error: gate.error }, { status: gate.status });
  }
  const b = ((await readJson(req)) ?? {}) as {
    userId?: string;
    body?: string;
    noteId?: string;
    remove?: boolean;
  };
  const db = createServiceClient();

  try {
    if (b.remove) {
      if (!isUuid(b.noteId)) {
        return NextResponse.json({ error: 'Nieprawidłowe noteId.' }, { status: 400 });
      }
      const { error } = await db.from('admin_notes').delete().eq('id', b.noteId);
      if (error) throw error;
      return NextResponse.json({ ok: true });
    }
    const text = typeof b.body === 'string' ? b.body.trim().slice(0, 1000) : '';
    if (!isUuid(b.userId) || !text) {
      return NextResponse.json({ error: 'Nieprawidłowe dane.' }, { status: 400 });
    }
    const { error } = await db
      .from('admin_notes')
      .insert({ user_id: b.userId, admin_id: gate.userId, body: text });
    if (error) throw error;
    await logAdminAction(gate.userId, 'note', { type: 'user', id: b.userId });
    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/admin/notes:POST', e);
    return NextResponse.json(
      { error: 'Nie udało się zapisać notatki (czy migracja 0043 jest zastosowana?).' },
      { status: 500 }
    );
  }
}
