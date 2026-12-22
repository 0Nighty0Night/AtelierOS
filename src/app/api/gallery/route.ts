import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { createGalleryImageBodySchema } from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { IMAGE_BODY_LIMIT, readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

/**
 * `POST /api/gallery` — zapis zdjęcia do `gallery_items` (PR-S4).
 *
 * Zastępuje bezpośredni INSERT z klienta (`saveGalleryImage` w
 * `community-client.ts`). Powody przeniesienia:
 *
 *   • rate-limit `gallery` (30/h) musi być egzekwowany po stronie serwera —
 *     limiter w `src/lib/rate-limit.ts` żyje w pamięci procesu, więc klient
 *     nie może go ominąć ani zresetować,
 *   • `user_id` bierze endpoint z sesji — nie da się „wstawić zdjęcia za
 *     kogoś” spreparowanym INSERT-em z cudzym `user_id`,
 *   • ban-check `accountBlockResponse` działa (przy bezpośrednim insercie
 *     trigger `enforce_not_banned` go NIE łapał, bo `auth.uid()` jest NULL
 *     w kontekście `service_role` — patrz `src/lib/ban-check.ts`),
 *   • walidacja `createGalleryImageBodySchema` (zod) odrzuca: nie-obraz,
 *     za długą nazwę, za duży base64 — bez potrzeby wchodzenia do bazy.
 *
 * Kolejność zgodna z `/api/posts/[id]/comments` i `/api/posts` (PR-S3):
 * ban-check → rate-limit → zod → insert. Ban-check idzie PIERWSZY, żeby
 * zbanowany nie zużywał slotu limitera.
 */
export async function POST(req: Request) {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const admin = createServiceClient();

  // Ten endpoint pisze przez `service_role`, więc trigger
  // `enforce_not_banned` (migracja 0020) go NIE łapie — `auth.uid()` jest
  // NULL w kontekście triggera. Jawny ban-check przed rate-limitem, tak jak
  // w komentarzach i postach.
  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  const limitResult = checkRateLimit('gallery', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const rawBody = await readJson(req, IMAGE_BODY_LIMIT);
  const parsed = createGalleryImageBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }

  const { name, dataUrl } = parsed.data;

  // `service_role` omija RLS, więc `user_id` MUSI pochodzić z sesji — nie
  // z body. Gdyby klient sam podawał `user_id`, mógłby wstawić zdjęcie
  // „za kogoś”. To ta sama zasada co w `POST /api/posts`.
  const { data: created, error } = await admin
    .from('gallery_items')
    .insert({ user_id: user.id, name, data_url: dataUrl })
    .select('id')
    .single();

  if (error || !created) {
    logServerError('api/gallery:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  // Kontrakt odpowiedzi zgodny z klientem: `saveGalleryImage` czyta
  // `{ id }` i zwraca `{ id }` / `null`. Nie dodajemy tu nic więcej,
  // bo `chat/page.tsx` i tak nie korzysta z innych pól.
  return NextResponse.json({ item: created });
}
