import { NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { canSubmitIn, contestPhase, createEntryBodySchema, scoresVisible } from '@/lib/contests';
import {
  hydrateEntries,
  isAdminUser,
  loadContest,
  optionalUserId,
  rankedScores,
} from '@/lib/contests-server';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { bannedResponseIfBanned } from '@/lib/ban-check';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAGE_MAX = 48;

/**
 * Galeria zgłoszeń: `?sort=top|new&offset=0&limit=24`.
 * Przy ukrytych ocenach `sort=top` zachowuje się jak `new` (ranking tajny).
 */
export async function GET(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const url = new URL(req.url);
  const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
  const limit = Math.min(PAGE_MAX, Math.max(1, Number(url.searchParams.get('limit')) || 24));

  const db = createServiceClient();
  const viewerId = await optionalUserId();
  const isAdmin = await isAdminUser(db, viewerId);
  const row = await loadContest(db, slug, isAdmin);
  if (!row) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  const show = scoresVisible(row, contestPhase(row), isAdmin);
  const sort = url.searchParams.get('sort') === 'top' && show ? 'top' : 'new';
  const { rows, ranks } = await rankedScores(db, row.id);
  const ordered =
    sort === 'top'
      ? [...rows].sort((a, b) => (ranks.get(a.entry_id) ?? 0) - (ranks.get(b.entry_id) ?? 0))
      : [...rows].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  const ids = ordered.slice(offset, offset + limit).map((r) => r.entry_id);
  const entries = await hydrateEntries(
    db, ids, new Map(rows.map((r) => [r.entry_id, r])), ranks, viewerId, show
  );
  return NextResponse.json({
    entries,
    sort,
    total: rows.length,
    nextOffset: offset + limit < rows.length ? offset + limit : null,
  });
}

/** Trigger `enforce_contest_entry` (0046) → statusy HTTP. */
const TRIGGER_ERRORS: Record<string, [number, string]> = {
  submissions_closed: [409, 'Zgłoszenia do tego konkursu są zamknięte.'],
  banned: [403, 'Konto jest zbanowane.'],
};

/** Jedna praca na osobę: z własnej galerii (`galleryItemId`) albo wgrana (`imageData`). */
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const userId = await optionalUserId();
  if (!userId) return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });

  const db = createServiceClient();
  const banned = await bannedResponseIfBanned(db, userId);
  if (banned) return banned;

  const limit = checkRateLimit('contestEntries', userId);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = createEntryBodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const row = await loadContest(db, slug, false);
  if (!row) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });
  if (!canSubmitIn(contestPhase(row))) {
    return NextResponse.json({ error: TRIGGER_ERRORS.submissions_closed[1], code: 'submissions_closed' }, { status: 409 });
  }

  const { title, note, galleryItemId, imageData } = parsed.data;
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
