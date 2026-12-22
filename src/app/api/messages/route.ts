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
import { accountBlockResponse } from '@/lib/ban-check';
import { IMAGE_BODY_LIMIT, readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/**
 * Kolumna `image_data` dochodzi dopiero w migracji 0011. Bez wariantu
 * zapasowego (patrz `selectMessages` / blok insertu w POST) na bazie bez
 * 0011 CAŁY czat zwracał 500: `GET /api/messages?with=…` się wywalał, więc
 * panel pokazywał „Artysta" (profil rozmówcy nigdy się nie doczytywał),
 * a wysyłka wiadomości kończyła się błędem. Reszta repo ma już taki
 * fallback (profile-client, api/users/[id], chat/page.tsx) — messages go
 * brakowało.
 */
const MESSAGE_COLUMNS =
  'id, sender_id, recipient_id, content, image_data, created_at, read_at';

const MESSAGE_COLUMNS_LEGACY =
  'id, sender_id, recipient_id, content, created_at, read_at';

interface MessageRow {
  id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  image_data: string | null;
  created_at: string;
  read_at: string | null;
}

type LegacyMessageRow = Omit<MessageRow, 'image_data'>;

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

/**
 * Rozpoznaje błąd PostgREST/Postgresa oznaczający brak KOLUMNY w schemacie.
 * PostgREST pakuje to na kilka sposobów ("Could not find the 'image_data'
 * column of 'messages' in the schema cache", "column messages.image_data
 * does not exist", …), więc sprawdzamy wszystkie znane warianty — a nazwę
 * kolumny wymuszamy, żeby nie łapać przypadkowych błędów.
 */
function isMissingColumnError(message: string, column: string): boolean {
  if (!message.includes(column)) return false;
  return (
    /Could not find the '?[\w]+'? column/i.test(message) ||
    /column .* does not exist/i.test(message) ||
    /column `?[\w]+`? of relation/i.test(message) ||
    (message.includes('column') && message.includes('schema cache'))
  );
}

/**
 * Jedno miejsce, w którym czytamy `messages` — najpierw z `image_data`,
 * a przy braku kolumny z zestawem legacy (image_data = null).
 * `error` jest `null` przy sukcesie, a przy porażce — surowym błędem
 * PostgREST (logujemy go, ale nigdy nie wysyłamy do klienta).
 *
 * Rzutowanie `as unknown as …` jest konieczne, bo bez wygenerowanego typu
 * `Database` supabase-js deklaruje `.data` jako `GenericStringError[]`
 * w gałęzi błędu — typy nie zachodzą na siebie i TS blokuje bezpośrednie
 * `as MessageRow[]`. Tutaj jesteśmy już po `if (!error)`, więc struktura
 * `data` jest z definicji zgodna z `select('…')`.
 */
async function selectMessages(
  admin: SupabaseClient,
  filter: { or: string; ascending: boolean; limit: number }
): Promise<{ rows: MessageRow[]; error: unknown }> {
  const run = (columns: string) =>
    admin
      .from('messages')
      .select(columns)
      .or(filter.or)
      .order('created_at', { ascending: filter.ascending })
      .limit(filter.limit);

  const full = await run(MESSAGE_COLUMNS);
  if (!full.error) {
    return {
      rows: (full.data ?? []) as unknown as MessageRow[],
      error: null,
    };
  }

  if (!isMissingColumnError(full.error.message, 'image_data')) {
    return { rows: [], error: full.error };
  }

  console.warn(
    '[api/messages] brak kolumny image_data (migracja 0011) — używam legacy SELECT.'
  );

  const legacy = await run(MESSAGE_COLUMNS_LEGACY);
  if (legacy.error) {
    return { rows: [], error: legacy.error };
  }

  return {
    rows: ((legacy.data ?? []) as unknown as LegacyMessageRow[]).map((row) => ({
      ...row,
      image_data: null,
    })),
    error: null,
  };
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
    const { rows, error: listError } = await selectMessages(admin, {
      or:
        `and(sender_id.eq.${user.id},recipient_id.eq.${other}),` +
        `and(sender_id.eq.${other},recipient_id.eq.${user.id})`,
      ascending: true,
      limit: 200,
    });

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

  const { rows: messages, error: listError } = await selectMessages(admin, {
    or: `sender_id.eq.${user.id},recipient_id.eq.${user.id}`,
    ascending: false,
    limit: 400,
  });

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

  for (const m of messages) {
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

  const admin = createServiceClient();

  // Ten endpoint pisze przez `service_role` (insert do `messages`
  // + insert/delete do `notifications`). Trigger `enforce_not_banned`
  // (migracja 0020) go NIE łapie — `auth.uid()` w kontekście service_role
  // jest NULL, więc trigger zwraca `new` bez sprawdzenia. Ban-check musi
  // iść tutaj, PRZED rate-limitem i body-parse: zbanowany nie powinien
  // zużywać slotu ani docierać do parsowania wejścia. Wzorzec skopiowany
  // z `/api/thoughts/route.ts` i `/api/posts/[id]/comments/route.ts`.
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  const limitResult = checkRateLimit('messages', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const rawBody = await readJson(req, IMAGE_BODY_LIMIT);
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

  if (!(await areFriends(admin, user.id, to))) {
    return NextResponse.json(
      { error: 'Pisać można tylko do znajomych.' },
      { status: 403 }
    );
  }

  const base = { sender_id: user.id, recipient_id: to, content };

  const fullInsert = await admin
    .from('messages')
    .insert({ ...base, image_data: imageData ?? null })
    .select(MESSAGE_COLUMNS)
    .single();

  let created: MessageRow | null =
    (fullInsert.data as MessageRow | null) ?? null;
  let insertError = fullInsert.error;

  if (insertError && isMissingColumnError(insertError.message, 'image_data')) {
    if (imageData) {
      // Baza bez kolumny na zdjęcia: NIE gubimy zdjęcia po cichu —
      // lepiej odesłać błąd, niż wysłać wiadomość bez załącznika.
      logServerError('api/messages:POST:insert:legacy-with-image', insertError);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    console.warn(
      '[api/messages] brak kolumny image_data (migracja 0011) — insert legacy.'
    );

    const legacyInsert = await admin
      .from('messages')
      .insert(base)
      .select(MESSAGE_COLUMNS_LEGACY)
      .single();

    const legacyRow =
      (legacyInsert.data as LegacyMessageRow | null) ?? null;
    created = legacyRow ? { ...legacyRow, image_data: null } : null;
    insertError = legacyInsert.error;
  }

  if (insertError || !created) {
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
      ...created,
      like_count: 0,
      liked_by_me: false,
    },
  });
}
