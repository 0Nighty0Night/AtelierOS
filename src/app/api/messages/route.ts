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

const MESSAGE_COLUMNS =
  'id, sender_id, recipient_id, content, image_data, created_at, read_at';

interface MessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  image_data: string | null;
  created_at: string;
  read_at: string | null;
}

interface LikeRow {
  message_id: string;
  user_id: string;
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

/**
 * Zbiera `message_likes` do sum per wiadomość + flaga "czy moje".
 * Zrobione w JS (nie w widoku Postgresa), żeby klient dostawał dokładnie ten
 * sam `DirectMessage` shape co dotąd i żeby liczby miały jedno źródło prawdy.
 */
async function loadLikeSummary(
  admin: SupabaseClient,
  messageIds: string[],
  viewerId: string
): Promise<Record<string, { count: number; mine: boolean }>> {
  const summary: Record<string, { count: number; mine: boolean }> = {};
  if (messageIds.length === 0) return summary;

  const { data, error } = await admin
    .from('message_likes')
    .select('message_id, user_id')
    .in('message_id', messageIds);

  if (error) {
    // Brak tabeli (migration 0011 nieruchomiona) nie może wywalić całego
    // wątku — wiadomości renderują się dalej, tylko bez serduszek.
    logServerError('api/messages:likes', error);
    return summary;
  }

  for (const row of (data ?? []) as LikeRow[]) {
    const entry = summary[row.message_id] ?? { count: 0, mine: false };
    entry.count += 1;
    if (row.user_id === viewerId) entry.mine = true;
    summary[row.message_id] = entry;
  }
  return summary;
}

function withLikes(
  rows: MessageRow[],
  summary: Record<string, { count: number; mine: boolean }>
) {
  return rows.map((row) => ({
    ...row,
    like_count: summary[row.id]?.count ?? 0,
    liked_by_me: summary[row.id]?.mine ?? false,
  }));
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
      .select(MESSAGE_COLUMNS)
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

    const rows = (messages ?? []) as MessageRow[];
    const actors = await loadActors(admin, [other]);
    const likes = await loadLikeSummary(
      admin,
      rows.map((row) => row.id),
      user.id
    );

    return NextResponse.json({
      messages: withLikes(rows, likes),
      user: actors[other] ?? null,
    });
  }

  const { data: messages, error: listError } = await admin
    .from('messages')
    .select(MESSAGE_COLUMNS)
    .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
    .order('created_at', { ascending: false })
    .limit(400);

  if (listError) {
    logServerError('api/messages:GET:conversations', listError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  const byOther = new Map<
    string,
    {
      lastMessage: string;
      lastHasImage: boolean;
      lastAt: string;
      unread: number;
    }
  >();

  for (const m of (messages ?? []) as MessageRow[]) {
    const otherId = m.sender_id === user.id ? m.recipient_id : m.sender_id;
    const entry = byOther.get(otherId);
    const isUnread = m.recipient_id === user.id && !m.read_at;

    if (!entry) {
      byOther.set(otherId, {
        lastMessage: m.content,
        lastHasImage: !!m.image_data,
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

  const { to, content, imageData } = parsed.data;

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
    .insert({
      sender_id: user.id,
      recipient_id: to,
      content,
      image_data: imageData ?? null,
    })
    .select(MESSAGE_COLUMNS)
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

  return NextResponse.json({
    message: {
      ...(message as MessageRow),
      like_count: 0,
      liked_by_me: false,
    },
  });
}
