import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { canSubmitIn, contestPhase, createEntryBodySchema } from '@/lib/contests';
import {
  contestBoard,
  hydrateEntries,
  loadContest,
  loadViewer,
  optionalUserId,
  viewOptions,
} from '@/lib/contests-server';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { accountBlockResponse } from '@/lib/ban-check';
import { IMAGE_BODY_LIMIT, readJson } from '@/lib/read-json';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAGE_MAX = 48;

/**
 * Galeria zgłoszeń: `?sort=top|new|random&offset=0&limit=24`.
 *  - przy ukrytych ocenach `top` zachowuje się jak `random` (ranking tajny),
 *  - `random` to stała dla danego widza i dnia kolejność — żeby prace z
 *    początku listy nie zbierały więcej głosów tylko dzięki pozycji,
 *  - prace zdyskwalifikowane widzi tylko ich autor i admin.
 */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const url = new URL(req.url);
  const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
  const limit = Math.min(PAGE_MAX, Math.max(1, Number(url.searchParams.get('limit')) || 24));

  const db = createServiceClient();
  const viewer = await loadViewer(db);
  const row = await loadContest(db, slug, viewer.isAdmin);
  if (!row) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  const board = await contestBoard(db, row);
  const { hydrate } = viewOptions(row, viewer, board.validCount);
  const asked = url.searchParams.get('sort');
  const sort =
    asked === 'top' && hydrate.showScores ? 'top'
    : asked === 'new' ? 'new'
    : asked === 'top' || asked === 'random' ? 'random'
    : 'new';

  const visible = board.rows.filter(
    (r) => !r.disqualified || viewer.isAdmin || r.user_id === viewer.id
  );
  const seed = `${viewer.id ?? 'guest'}:${new Date().toISOString().slice(0, 10)}`;
  const ordered =
    sort === 'top'
      ? board.sortTop().filter((r) => visible.includes(r))
      : sort === 'random'
        ? [...visible].sort((a, b) => hash(seed + a.entry_id) - hash(seed + b.entry_id))
        : [...visible].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const ids = ordered.slice(offset, offset + limit).map((r) => r.entry_id);
  const entries = await hydrateEntries(db, ids, board.byId, board.standings, hydrate);
  return NextResponse.json({
    entries,
    sort,
    total: ordered.length,
    nextOffset: offset + limit < ordered.length ? offset + limit : null,
  });
}

/** Szybki, deterministyczny hash (FNV-1a) do kolejności „losowej”. */
function hash(s: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** Trigger `enforce_contest_entry` (0046) → statusy HTTP. */
const TRIGGER_ERRORS: Record<string, [number, string]> = {
  submissions_closed: [409, 'Zgłoszenia do tego konkursu są zamknięte.'],
  banned: [403, 'Konto jest zbanowane.'],
  account_too_new: [403, 'Twoje konto jest za młode, by wziąć udział w tym konkursie.'],
  contest_full: [409, 'Limit uczestników tego konkursu jest wyczerpany.'],
};

/** Jedna praca na osobę: z własnej galerii (`galleryItemId`) albo wgrana (`imageData`). */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const userId = await optionalUserId();
  if (!userId) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });

  const db = createServiceClient();
  const banned = await accountBlockResponse(db, userId);
  if (banned) return banned;

  const limit = checkRateLimit('contestEntries', userId);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = createEntryBodySchema.safeParse(await readJson(req, IMAGE_BODY_LIMIT));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const row = await loadContest(db, slug, false);
  if (!row) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });
  if (!canSubmitIn(contestPhase(row))) {
    return NextResponse.json({ error: TRIGGER_ERRORS.submissions_closed[1], code: 'submissions_closed' }, { status: 409 });
  }

  const { title, note, galleryItemId, imageData } = parsed.data;
  // Źródło pracy ustawione w kreatorze: tylko z galerii albo tylko nowy plik.
  if (
    (row.entry_source === 'gallery' && !galleryItemId) ||
    (row.entry_source === 'upload' && !imageData)
  ) {
    return NextResponse.json(
      {
        error:
          row.entry_source === 'gallery'
            ? 'W tym konkursie zgłaszasz pracę z własnej galerii.'
            : 'W tym konkursie wgrywasz nowy plik z pracą.',
        code: 'entry_source',
      },
      { status: 400 }
    );
  }
  let image = imageData ?? null;
  if (galleryItemId) {
    const { data: item } = await db
      .from('gallery_items')
      .select('data_url')
      .eq('id', galleryItemId)
      .eq('user_id', userId)
      .maybeSingle();
    if (!item) {
      return NextResponse.json({ error: 'Nie znaleziono zdjęcia w twojej galerii.' }, { status: 404 });
    }
    image = item.data_url as string;
  }

  const { data: created, error } = await db
    .from('contest_entries')
    .insert({ contest_id: row.id, user_id: userId, title, note, image_data: image })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') {
      return NextResponse.json(
        { error: 'Masz już pracę w tym konkursie.', code: 'already_entered' },
        { status: 409 }
      );
    }
    const known = TRIGGER_ERRORS[error.message];
    if (known) return NextResponse.json({ error: known[1], code: error.message }, { status: known[0] });
    logServerError('api/contests/[slug]/entries:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  return NextResponse.json({ id: created.id });
}
