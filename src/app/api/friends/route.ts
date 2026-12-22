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
import {
  friendActionSchema,
  friendsQuerySchema,
  type FriendAction,
} from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

interface FriendshipRow {
  id: string;
  requester_id: string;
  addressee_id: string;
  status: 'pending' | 'accepted' | 'declined';
}

function pairFilter(a: string, b: string): string {
  return (
    `and(requester_id.eq.${a},addressee_id.eq.${b}),` +
    `and(requester_id.eq.${b},addressee_id.eq.${a})`
  );
}

async function findPair(
  admin: SupabaseClient,
  a: string,
  b: string
): Promise<FriendshipRow | null> {
  const { data } = await admin
    .from('friendships')
    .select('id, requester_id, addressee_id, status')
    .or(pairFilter(a, b))
    .maybeSingle();
  return (data as FriendshipRow | null) ?? null;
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
  const parsedQuery = friendsQuerySchema.safeParse({
    user_id: url.searchParams.get('user_id') ?? undefined,
  });
  if (!parsedQuery.success) {
    return NextResponse.json(
      { error: invalidInputMessage('user_id') },
      { status: 400 }
    );
  }

  const admin = createServiceClient();
  const otherId = parsedQuery.data.user_id;

  if (otherId) {
    if (otherId === user.id) {
      return NextResponse.json({ state: 'none', friendshipId: null });
    }
    const pair = await findPair(admin, user.id, otherId);
    if (!pair) {
      return NextResponse.json({ state: 'none', friendshipId: null });
    }
    if (pair.status === 'accepted') {
      return NextResponse.json({ state: 'friends', friendshipId: pair.id });
    }
    if (pair.status === 'pending') {
      return NextResponse.json({
        state: pair.requester_id === user.id ? 'pending_out' : 'pending_in',
        friendshipId: pair.id,
      });
    }
    return NextResponse.json({ state: 'none', friendshipId: null });
  }

  const { data: rows, error: listError } = await admin
    .from('friendships')
    .select('id, requester_id, addressee_id, status')
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

  if (listError) {
    logServerError('api/friends:GET:list', listError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  const friends: string[] = [];
  const incoming: string[] = [];
  const outgoing: string[] = [];

  for (const row of (rows ?? []) as FriendshipRow[]) {
    const mine = row.requester_id === user.id;
    const other = mine ? row.addressee_id : row.requester_id;
    if (row.status === 'accepted') friends.push(other);
    else if (row.status === 'pending') (mine ? outgoing : incoming).push(other);
  }

  const actors = await loadActors(admin, Array.from(new Set([
    ...friends,
    ...incoming,
    ...outgoing,
  ])));

  return NextResponse.json({
    friends: friends.map((id) => actors[id]).filter(Boolean),
    incoming: incoming.map((id) => actors[id]).filter(Boolean),
    outgoing: outgoing.map((id) => actors[id]).filter(Boolean),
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

  // Zbanowany nie lajkuje / nie zaprasza — przed rate-limitem, jak w comments.
  const banned = await accountBlockResponse(createServiceClient(), user.id);
  if (banned) return banned;

  const limitResult = checkRateLimit('friendRequests', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const rawBody = await readJson(req);
  const parsed = friendActionSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }

  const { targetId, action }: { targetId: string; action: FriendAction } =
    parsed.data;

  if (targetId === user.id) {
    return NextResponse.json(
      { error: invalidInputMessage('targetId') },
      { status: 400 }
    );
  }

  const admin = createServiceClient();
  const pair = await findPair(admin, user.id, targetId);
  const now = new Date().toISOString();

  if (action === 'request') {
    if (pair) {
      if (pair.status === 'accepted') {
        return NextResponse.json({ ok: true, state: 'friends' });
      }
      if (pair.status === 'pending') {
        if (pair.requester_id === user.id) {
          return NextResponse.json({ ok: true, state: 'pending_out' });
        }
        // To oni zaprosili mnie — traktuj "zaproś" jako akceptację.
        const { error: acceptError } = await admin
          .from('friendships')
          .update({ status: 'accepted', updated_at: now })
          .eq('id', pair.id);
        if (acceptError) {
          logServerError('api/friends:POST:request:accept', acceptError);
          return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
        }
        await admin
          .from('notifications')
          .delete()
          .eq('user_id', user.id)
          .eq('actor_id', targetId)
          .eq('type', 'friend_request');
        await admin.from('notifications').insert({
          user_id: targetId,
          actor_id: user.id,
          type: 'friend_accept',
        });
        return NextResponse.json({ ok: true, state: 'friends' });
      }
      const { error: reRequestError } = await admin
        .from('friendships')
        .update({
          status: 'pending',
          requester_id: user.id,
          addressee_id: targetId,
          updated_at: now,
        })
        .eq('id', pair.id);
      if (reRequestError) {
        logServerError('api/friends:POST:request:reopen', reRequestError);
        return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
      }
    } else {
      const { error: insertError } = await admin
        .from('friendships')
        .insert({ requester_id: user.id, addressee_id: targetId })
        .select('id');
      if (insertError) {
        logServerError('api/friends:POST:request:insert', insertError);
        return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
      }
    }

    // Invite, cancel, invite again must not flood the other person.
    const { count } = await admin
      .from('notifications')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', targetId)
      .eq('actor_id', user.id)
      .eq('type', 'friend_request')
      .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());
    if (!count) {
      await admin.from('notifications').insert({
        user_id: targetId,
        actor_id: user.id,
        type: 'friend_request',
      });
    }
    return NextResponse.json({ ok: true, state: 'pending_out' });
  }

  if (action === 'accept') {
    if (!pair || pair.status !== 'pending') {
      return NextResponse.json(
        { error: 'Brak oczekującego zaproszenia.' },
        { status: 400 }
      );
    }
    if (pair.addressee_id !== user.id) {
      return NextResponse.json(
        { error: 'To zaproszenie nie jest skierowane do Ciebie.' },
        { status: 403 }
      );
    }

    const { error: acceptError } = await admin
      .from('friendships')
      .update({ status: 'accepted', updated_at: now })
      .eq('id', pair.id);
    if (acceptError) {
      logServerError('api/friends:POST:accept', acceptError);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    await admin
      .from('notifications')
      .delete()
      .eq('user_id', user.id)
      .eq('actor_id', pair.requester_id)
      .eq('type', 'friend_request');

    await admin.from('notifications').insert({
      user_id: pair.requester_id,
      actor_id: user.id,
      type: 'friend_accept',
    });

    return NextResponse.json({ ok: true, state: 'friends' });
  }

  if (action === 'decline') {
    if (!pair || pair.status !== 'pending' || pair.addressee_id !== user.id) {
      return NextResponse.json({ ok: true, state: 'none' });
    }
    await admin.from('friendships').delete().eq('id', pair.id);
    await admin
      .from('notifications')
      .delete()
      .eq('user_id', user.id)
      .eq('actor_id', pair.requester_id)
      .eq('type', 'friend_request');
    return NextResponse.json({ ok: true, state: 'none' });
  }

  // remove
  if (pair) {
    await admin.from('friendships').delete().eq('id', pair.id);
  }
  return NextResponse.json({ ok: true, state: 'none' });
}
