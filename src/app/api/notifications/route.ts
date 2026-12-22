import { NextRequest, NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { GENERIC_ERROR, logServerError } from '@/lib/api-errors';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

interface NotificationRow {
  id: string;
  actor_id: string | null;
  type: string;
  post_id: string | null;
  payload: unknown;
  read_at: string | null;
  created_at: string;
}

export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const admin = createServiceClient();

  const { data: rows, error } = await admin
    .from('notifications')
    .select('id, actor_id, type, post_id, payload, read_at, created_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) {
    logServerError('api/notifications:GET:list', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  const actorIds = Array.from(
    new Set(
      ((rows ?? []) as NotificationRow[])
        .map((r) => r.actor_id)
        .filter((id): id is string => !!id)
    )
  );

  const actorsById: Record<
    string,
    { id: string; display_name: string | null; avatar_url: string | null }
  > = {};

  if (actorIds.length > 0) {
    const { data: profiles } = await admin
      .from('profiles')
      .select('id, display_name, avatar_url')
      .in('id', actorIds);

    for (const p of profiles ?? []) {
      actorsById[p.id] = {
        id: p.id as string,
        display_name: (p.display_name as string | null) ?? null,
        avatar_url: (p.avatar_url as string | null) ?? null,
      };
    }
  }

  const { count } = await admin
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', user.id)
    .is('read_at', null);

  return NextResponse.json({
    notifications: ((rows ?? []) as NotificationRow[]).map((r) => ({
      id: r.id,
      type: r.type,
      post_id: r.post_id ?? null,
      payload: (r.payload as Record<string, unknown> | null) ?? null,
      read_at: r.read_at ?? null,
      created_at: r.created_at,
      actor: r.actor_id ? actorsById[r.actor_id] ?? null : null,
    })),
    unread: count ?? 0,
  });
}

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const body = (await readJson(req)) as { action?: unknown } | null;

  if (body?.action !== 'mark_all_read') {
    return NextResponse.json({ error: 'Nieznana akcja.' }, { status: 400 });
  }

  const admin = createServiceClient();
  const { error } = await admin
    .from('notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', user.id)
    .is('read_at', null);

  if (error) {
    logServerError('api/notifications:POST:mark_all_read', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
