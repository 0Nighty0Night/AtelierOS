import { NextResponse } from 'next/server';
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
import { bannedResponseIfBanned } from '@/lib/ban-check';

export const runtime = 'nodejs';

const UNIQUE_VIOLATION = '23505';

interface MessageOwnerRow {
  id: string;
  sender_id: string;
  recipient_id: string;
}

/**
 * Przełącza serduszko pod pojedynczą wiadomością prywatną.
 *
 * Tylko dwaj uczestnicy rozmowy mogą reagować — sprawdzamy to na samym
 * wierszu wiadomości (a nie przez lookup znajomości), więc polubienia nie
 * da się przypiąć do wiadomości, w której się nie uczestniczy.
 */
export async function POST(
  _req: Request,
  ctx: { params: Promise<{ id: string }> }
) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  // Zbanowany nie lajkuje / nie zaprasza — przed rate-limitem, jak w comments.
  const banned = await bannedResponseIfBanned(createServiceClient(), user.id);
  if (banned) return banned;

  const limitResult = checkRateLimit('likes', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const { id } = await ctx.params;
  if (!id || !uuidSchema.safeParse(id).success) {
    return NextResponse.json(
      { error: invalidInputMessage('id') },
      { status: 400 }
    );
  }

  const admin = createServiceClient();

  const { data: message, error: messageError } = await admin
    .from('messages')
    .select('id, sender_id, recipient_id')
    .eq('id', id)
    .maybeSingle();

  if (messageError) {
    logServerError('api/messages/[id]/like:POST:message', messageError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  if (!message) {
    return NextResponse.json(
      { error: 'Nie ma takiej wiadomości.' },
      { status: 404 }
    );
  }

  const row = message as MessageOwnerRow;
  if (row.sender_id !== user.id && row.recipient_id !== user.id) {
    return NextResponse.json(
      { error: 'Brak dostępu do tej wiadomości.' },
      { status: 403 }
    );
  }

  const { data: existing, error: existingError } = await admin
    .from('message_likes')
    .select('message_id')
    .eq('message_id', id)
    .eq('user_id', user.id)
    .maybeSingle();

  if (existingError) {
    logServerError('api/messages/[id]/like:POST:existing', existingError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  let liked: boolean;

  if (existing) {
    const { error } = await admin
      .from('message_likes')
      .delete()
      .eq('message_id', id)
      .eq('user_id', user.id);

    if (error) {
      logServerError('api/messages/[id]/like:POST:delete', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }
    liked = false;
  } else {
    const { error } = await admin
      .from('message_likes')
      .insert({ message_id: id, user_id: user.id });

    // Podwójny klik może trafić dwa inserty; drugi wywala composite PK.
    // Traktujemy to jako "już polubione", nie jako 500.
    const code = (error as { code?: string } | null)?.code;
    const race = !!error && code === UNIQUE_VIOLATION;

    if (error && !race) {
      logServerError('api/messages/[id]/like:POST:insert', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }
    liked = true;
  }

  const { count, error: countError } = await admin
    .from('message_likes')
    .select('message_id', { count: 'exact', head: true })
    .eq('message_id', id);

  if (countError) {
    logServerError('api/messages/[id]/like:POST:count', countError);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  return NextResponse.json({ liked, count: count ?? 0 });
}
