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

export const runtime = 'nodejs';

const MAX_IDS = 50;

const PUBLIC_PROFILE_COLUMNS =
  'id, display_name, avatar_url, is_admin, is_banned';
const PUBLIC_PROFILE_COLUMNS_LEGACY = 'id, display_name, avatar_url';

function isMissingColumnError(message: string): boolean {
  return (
    /Could not find the '?[\w]+'? column/i.test(message) ||
    /column .* does not exist/i.test(message) ||
    /column `?[\w]+`? of relation/i.test(message) ||
    (message.includes('column') && message.includes('schema cache'))
  );
}

type Row = {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
  is_admin?: boolean;
  is_banned?: boolean;
};

export async function GET(req: NextRequest) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const raw = new URL(req.url).searchParams.get('ids') ?? '';
  const ids = Array.from(
    new Set(
      raw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  );

  if (ids.length === 0) {
    return NextResponse.json({ profiles: [] });
  }
  if (ids.length > MAX_IDS) {
    return NextResponse.json(
      { error: invalidInputMessage('ids') },
      { status: 400 }
    );
  }
  if (ids.some((id) => !uuidSchema.safeParse(id).success)) {
    return NextResponse.json(
      { error: invalidInputMessage('ids') },
      { status: 400 }
    );
  }

  try {
    const admin = createServiceClient();

    const primary = await admin
      .from('profiles')
      .select(PUBLIC_PROFILE_COLUMNS)
      .in('id', ids);

    let rows: Row[];

    if (primary.error && isMissingColumnError(primary.error.message)) {
      const legacy = await admin
        .from('profiles')
        .select(PUBLIC_PROFILE_COLUMNS_LEGACY)
        .in('id', ids);
      if (legacy.error) {
        logServerError('api/profiles/public:GET:legacy', legacy.error);
        return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
      }
      rows = (legacy.data ?? []) as Row[];
    } else if (primary.error) {
      logServerError('api/profiles/public:GET', primary.error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    } else {
      rows = (primary.data ?? []) as Row[];
    }

    return NextResponse.json({
      profiles: rows.map((p) => ({
        id: p.id,
        display_name: p.display_name ?? null,
        avatar_url: p.avatar_url ?? null,
        is_admin: p.is_admin === true,
        is_banned: p.is_banned === true,
      })),
    });
  } catch (e) {
    logServerError('api/profiles/public:GET:unhandled', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
