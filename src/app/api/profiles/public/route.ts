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

/**
 * Publiczne karty profili: `id`, `display_name`, `avatar_url`.
 *
 * PO CO OSOBNY ENDPOINT
 * ─────────────────────
 * `0001_init.sql` ma politykę `profiles select own using (auth.uid() = id)`,
 * więc klient przeglądarkowy NIE odczyta cudzego profilu. Wszędzie tam, gdzie
 * pokazujemy drugą osobę (członkowie grupy, autor zaproszenia, nadawca
 * wiadomości grupowej) `select('id, display_name, avatar_url')` zwracał
 * 0 wierszy — bez błędu — i UI pokazywało `t('common.artist')` / „—".
 *
 * ŚWIADOMIE NIE luzujemy polityki `profiles`: tabela trzyma
 * `gemini_api_key_encrypted` / `groq_api_key_encrypted`, a polityka
 * `using (true)` wystawiłaby je każdemu zalogowanemu. Tutaj service role
 * omija RLS, ale SELECT jest ograniczony do trzech kolumn publicznych —
 * dokładnie tych, które i tak renderujemy w UI.
 *
 * Wymaga zalogowanej sesji (401 bez niej), żeby endpoint nie był publicznym
 * spisem użytkowników.
 */

/**
 * Twardy limit ID na jedno żądanie. Klient (`loadPublicActors`
 * w social-client.ts) chunkuje po tyle samo, więc ten limit nigdy nie powinien
 * zostać przekroczony — jeśli zostanie, to znaczy, że wołający idzie poza
 * helperem.
 */
const MAX_IDS = 50;

const PUBLIC_PROFILE_COLUMNS = 'id, display_name, avatar_url';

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
    const { data, error } = await admin
      .from('profiles')
      .select(PUBLIC_PROFILE_COLUMNS)
      .in('id', ids);

    if (error) {
      logServerError('api/profiles/public:GET', error);
      return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
    }

    return NextResponse.json({
      profiles: (data ?? []).map((p) => ({
        id: p.id as string,
        display_name: (p.display_name as string | null) ?? null,
        avatar_url: (p.avatar_url as string | null) ?? null,
      })),
    });
  } catch (e) {
    logServerError('api/profiles/public:GET:unhandled', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
