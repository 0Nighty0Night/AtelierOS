import { NextRequest, NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import {
  GENERIC_ERROR,
  invalidInputMessage,
  logServerError,
} from '@/lib/api-errors';
import { uuidSchema } from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/** Myśl żyje 24 h — jak notatki na Messengerze/Instagramie. */
const THOUGHT_TTL_MS = 24 * 60 * 60 * 1000;
const THOUGHT_MAX_LENGTH = 200;
const THOUGHT_COLUMNS = 'id, user_id, content, created_at, expires_at';

interface ThoughtRow {
  id: string;
  user_id: string;
  content: string;
  created_at: string;
  expires_at: string;
}

type AdminClient = ReturnType<typeof createServiceClient>;

function expiresIn24h(): string {
  return new Date(Date.now() + THOUGHT_TTL_MS).toISOString();
}

async function loadActiveThought(
  admin: AdminClient,
  userId: string
): Promise<ThoughtRow | null> {
  const { data, error } = await admin
    .from('thoughts')
    .select(THOUGHT_COLUMNS)
    .eq('user_id', userId)
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error) {
    logServerError('api/thoughts:loadActiveThought', error);
    return null;
  }
  return (data as ThoughtRow | null) ?? null;
}

export async function GET(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const url = new URL(req.url);
  const scope = url.searchParams.get('scope');

  try {
    const admin = createServiceClient();
    const nowIso = new Date().toISOString();

    // 1) Myśli wszystkich znajomych — jedno źródło dla paska znajomych.
    if (scope === 'friends') {
      const { data: links, error: linksError } = await admin
        .from('friendships')
        .select('requester_id, addressee_id')
        .eq('status', 'accepted')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

      if (linksError) {
        logServerError('api/thoughts:GET:friendships', linksError);
        return NextResponse.json({ thoughts: [] });
      }

      const friendIds = Array.from(
        new Set<string>(
          (links ?? []).map((row) =>
            row.requester_id === user.id ? row.addressee_id : row.requester_id
          )
        )
      );

      if (friendIds.length === 0) {
        return NextResponse.json({ thoughts: [] });
      }

      const { data, error } = await admin
        .from('thoughts')
        .select(THOUGHT_COLUMNS)
        .in('user_id', friendIds)
        .gt('expires_at', nowIso)
        .order('created_at', { ascending: false });

      if (error) {
        logServerError('api/thoughts:GET:list', error);
        return NextResponse.json({ thoughts: [] });
      }

      // Jeden wpis na osobę: najnowsza aktywna myśl.
      const latest = new Map<string, ThoughtRow>();
      for (const row of (data ?? []) as ThoughtRow[]) {
        if (!latest.has(row.user_id)) latest.set(row.user_id, row);
      }

      return NextResponse.json({ thoughts: [...latest.values()] });
    }

    // 2) Konkretny użytkownik (albo własna myśl, gdy brak parametru).
    const requestedId = url.searchParams.get('user_id') ?? user.id;
    if (!uuidSchema.safeParse(requestedId).success) {
      return NextResponse.json(
        { error: invalidInputMessage('user_id') },
        { status: 400 }
      );
    }

    const thought = await loadActiveThought(admin, requestedId);
    return NextResponse.json({ thought });
  } catch (e) {
    logServerError('api/thoughts:GET:unhandled', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  // `createServiceClient()` może rzucić, gdy brakuje env (SUPABASE_SERVICE_ROLE_KEY);
  // wtedy 500 z logiem, tak jak dotychczas.
  let admin: AdminClient;
  try {
    admin = createServiceClient();
  } catch (e) {
    logServerError('api/thoughts:POST:init', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  // Ban-check: endpoint pisze przez service_role, więc trigger
  // `enforce_not_banned` (migracja 0020) go NIE łapie. Robimy to tutaj,
  // PRZED rate-limitem i insertem — zbanowany nie zużywa slotu i nie
  // dociera do tabeli.
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  const limitResult = checkRateLimit('thoughts', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const body = (await readJson(req)) as { content?: unknown } | null;
  const content =
    typeof body?.content === 'string' ? body.content.trim() : '';

  if (!content || content.length > THOUGHT_MAX_LENGTH) {
    return NextResponse.json(
      { error: invalidInputMessage('content') },
      { status: 400 }
    );
  }

  try {
    // Jedna aktywna myśl na użytkownika — nowa zastępuje poprzednią.
    const { error: clearError } = await admin
      .from('thoughts')
      .delete()
      .eq('user_id', user.id);

    if (clearError) {
      logServerError('api/thoughts:POST:clear', clearError);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    const { data, error } = await admin
      .from('thoughts')
      .insert({
        user_id: user.id,
        content,
        expires_at: expiresIn24h(),
      })
      .select(THOUGHT_COLUMNS)
      .single();

    if (error) {
      logServerError('api/thoughts:POST:insert', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    return NextResponse.json({ thought: data as ThoughtRow });
  } catch (e) {
    logServerError('api/thoughts:POST:unhandled', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}

export async function DELETE() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  try {
    const admin = createServiceClient();
    const { error } = await admin
      .from('thoughts')
      .delete()
      .eq('user_id', user.id);

    if (error) {
      logServerError('api/thoughts:DELETE', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (e) {
    logServerError('api/thoughts:DELETE:unhandled', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
