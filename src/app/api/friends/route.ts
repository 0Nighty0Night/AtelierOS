import { NextRequest, NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { SupabaseClient } from '@supabase/supabase-js';

export const runtime = 'nodejs';

type FriendAction = 'request' | 'accept' | 'decline' | 'remove';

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

  const admin = createServiceClient();
  const url = new URL(req.url);
  const otherId = url.searchParams.get('user_id');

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

  const { data: rows } = await admin
    .from('friendships')
    .select('id, requester_id, addressee_id, status')
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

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

  const body = await req.json().catch(() => ({}));
  const targetId = typeof body?.targetId === 'string' ? body.targetId : '';
  const action = body?.action as FriendAction | undefined;

  if (!targetId || targetId === user.id) {
    return NextResponse.json(
      { error: 'Nieprawidłowy użytkownik.' },
      { status: 400 }
    );
  }
  if (
    action !== 'request' &&
    action !== 'accept' &&
    action !== 'decline' &&
    action !== 'remove'
  ) {
    return NextResponse.json({ error: 'Nieznana akcja.' }, { status: 400 });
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
        await admin
          .from('friendships')
          .update({ status: 'accepted', updated_at: now })
          .eq('id', pair.id);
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
      await admin
        .from('friendships')
        .update({
          status: 'pending',
          requester_id: user.id,
          addressee_id: targetId,
          updated_at: now,
        })
        .eq('id', pair.id);
    } else {
      const { error } = await admin
        .from('friendships')
        .insert({ requester_id: user.id, addressee_id: targetId })
        .select('id');
      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }
    }

    await admin.from('notifications').insert({
      user_id: targetId,
      actor_id: user.id,
      type: 'friend_request',
    });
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

    await admin
      .from('friendships')
      .update({ status: 'accepted', updated_at: now })
      .eq('id', pair.id);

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
