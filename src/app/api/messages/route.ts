import { NextRequest, NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { SupabaseClient } from '@supabase/supabase-js';
import {
  GENERIC_ERROR,
  INVALID_INPUT,
  invalidInputMessage,
  logServerError,
} from '@/lib/api-errors';
import { createMessageSchema, messagesQuerySchema } from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';

export const runtime = 'nodejs';

interface MessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  created_at: string;
  read_at: string | null;
}

function pairFilter(a: string, b: string): string {
  return (
    `and(requester_id.eq.${a},addressee_id.eq.${b}),` +
    `and(requester_id.eq.${b},addressee_id.eq.${a})`
  );
}

async function areFriends(
  admin: SupabaseClient,
  a: string,
  b: string
): Promise<boolean> {
  const { data } = await admin
    .from('friendships')
    .select('id, status')
    .or(pairFilter(a, b))
    .maybeSingle();
  return !!data && data.status === 'accepted';
}

async function loadActors(
  admin: SupabaseClient,
  ids: string[]
): Promise<Record<string, { id: string; display_name: string | null; avatar_url: string | null }>> {
  const map: Record<
    string,
    { id: string; display_name: string | null; avatar_url: string | null }
  > = {};
  if (ids.length === 0) return map;

  const { data } = await admin
    .from('profiles')
    .select('id, display_name, avatar_url')
    .in('id', ids);

  for (const p of data ?? []) {
    map[p.id] = {
      id: p.id as string,
      display_name: (p.display_name as string | null) ?? null,
      avatar_url: (p.avatar_url as string | null) ?? null,
    };
  }
  return map;
}

export async function GET(req: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const url = new URL(req.url);
  const parsedQuery = messagesQuerySchema.safeParse({
    with: url.searchParams.get('with') ?? undefined,
  });
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: invalidInputMessage('with') },
      { status: 400 }
    );
  }

  const admin = createServiceClient();
  const other = parsedQuery.data.with;

  if (other) {
    const { data: messages, error: listError } = await admin
      .from('messages')
      .select('id, sender_id, recipient_id, content, created_at, read_at')
      .or(
        `and(sender_id.eq.${user.id},recipient_id.eq.${other}),` +
          `and(sender_id.eq.${other},recipient_id.eq.${user.id})`
      )
      .order('created_at', { ascending: true })
      .limit(200);

    if (listError) {
      logServerError('api/messages:GET:thread', listError);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    // Otwarcie rozmowy = przeczytanie odebranych wiadomości.
    await admin
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', user.id)
      .eq('sender_id', other)
      .is('read_at', null);

    const actors = await loadActors(admin, [other]);

    return NextResponse.json({
      messages: (messages ?? []) as MessageRow[],
      user: actors[other] ?? null,
    });
  }

  const { data: messages, error: listError } = await admin
    .from('messages')
    .select('id, sender_id, recipient_id, content, created_at, read_at')
    .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
    .order('created_at', { ascending: false })
    .limit(400);

  if (listError) {
    logServerError('api/messages:GET:conversations', listError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  const byOther = new Map<
    string,
    { lastMessage: string; lastAt: string; unread: number }
  >();

  for (const m of (messages ?? []) as MessageRow[]) {
    const other = m.sender_id === user.id ? m.recipient_id : m.sender_id;
    const entry = byOther.get(other);
    const isUnread = m.recipient_id === user.id && !m.read_at;

    if (!entry) {
      byOther.set(other, {
        lastMessage: m.content,
        lastAt: m.created_at,
        unread: isUnread ? 1 : 0,
      });
    } else if (isUnread) {
      entry.unread += 1;
    }
  }

  const actors = await loadActors(admin, Array.from(byOther.keys()));

  const conversations = Array.from(byOther.entries())
    .map(([id, value]) => {
      const actor = actors[id];
      if (!actor) return null;
      return { user: actor, ...value };
    })
    .filter((c): c is NonNullable<typeof c> => c !== null)
    .sort((a, b) => (a.lastAt < b.lastAt ? 1 : -1));

  return NextResponse.json({ conversations });
}

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const limitResult = checkRateLimit('messages', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const rawBody = await req.json().catch(() => null);
  const parsed = createMessageSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }

  const { to, content } = parsed.data;

  if (to === user.id) {
    return NextResponse.json(
      { error: invalidInputMessage('to') },
      { status: 400 }
    );
  }

  const admin = createServiceClient();

  if (!(await areFriends(admin, user.id, to))) {
    return NextResponse.json(
      { error: 'Pisać można tylko do znajomych.' },
      { status: 403 }
    );
  }

  const { data: message, error: insertError } = await admin
    .from('messages')
    .insert({ sender_id: user.id, recipient_id: to, content })
    .select('id, sender_id, recipient_id, content, created_at, read_at')
    .single();

  if (insertError || !message) {
    logServerError('api/messages:POST:insert', insertError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  // Jedno nieprzeczytane powiadomienie na nadawcę — kolejne wiadomości go
  // zastępują, zamiast zasypywać historię.
  await admin
    .from('notifications')
    .delete()
    .eq('user_id', to)
    .eq('actor_id', user.id)
    .eq('type', 'message')
    .is('read_at', null);

  await admin.from('notifications').insert({
    user_id: to,
    actor_id: user.id,
    type: 'message',
    payload: { preview: content.slice(0, 80) },
  });

  return NextResponse.json({ message });
}
