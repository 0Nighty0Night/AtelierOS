import { NextResponse } from 'next/server';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { GENERIC_ERROR, logServerError } from '@/lib/api-errors';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import {
  EXPORT_FORMAT,
  EXPORT_MAX_PAGES,
  EXPORT_PAGE_SIZE,
  EXPORT_SOURCES,
  EXPORT_VERSION,
  RECEIVED_RATINGS_OMIT,
  exportFilename,
  matchFilter,
  omitColumns,
} from '@/lib/account-export';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const SCOPE = 'api/settings/export:GET';

type Admin = ReturnType<typeof createServiceClient>;
type Row = Record<string, unknown>;

interface Fetched {
  rows: Row[];
  truncated: boolean;
}

/** Strony po EXPORT_PAGE_SIZE wierszy w stałej kolejności (klucz główny). */
async function fetchAll(
  admin: Admin,
  table: string,
  order: readonly string[],
  filter: (q: ReturnType<ReturnType<Admin['from']>['select']>) => typeof q
): Promise<Fetched> {
  const rows: Row[] = [];
  for (let page = 0; page < EXPORT_MAX_PAGES; page++) {
    let q = filter(admin.from(table).select('*'));
    for (const col of order) q = q.order(col, { ascending: true });
    const from = page * EXPORT_PAGE_SIZE;
    const { data, error } = await q.range(from, from + EXPORT_PAGE_SIZE - 1);
    if (error) throw Object.assign(new Error(`export ${table}`), { cause: error });
    const batch = (data ?? []) as Row[];
    rows.push(...batch);
    if (batch.length < EXPORT_PAGE_SIZE) return { rows, truncated: false };
  }
  return { rows, truncated: true };
}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

/**
 * Pobranie wszystkich danych konta jako jeden plik JSON (RODO: prawo do
 * przenoszenia danych). Działa także dla zbanowanego konta — to odczyt
 * wyłącznie jego własnych danych. Bez sekretów: zaszyfrowane klucze AI,
 * subskrypcje push i notatki administracji nie trafiają do pliku.
 */
export async function GET() {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
  }

  const limit = checkRateLimit('accountExport', user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const admin = createServiceClient();
  const data: Record<string, unknown> = {};
  const truncated: string[] = [];

  try {
    for (const src of EXPORT_SOURCES) {
      const res = await fetchAll(admin, src.table, src.order, (q) =>
        src.match.length === 1 ? q.eq(src.match[0], user.id) : q.or(matchFilter(src.match, user.id))
      );
      const rows = res.rows.map((r) => omitColumns(r, src.omit));
      data[src.key] = src.key === 'profile' ? (rows[0] ?? null) : rows;
      if (res.truncated) truncated.push(src.key);
    }

    // Elementy tablic referencji należą do tablic, nie do user_id.
    const boardIds = ((data.reference_boards as Row[]) ?? []).map((b) => String(b.id));
    const referenceItems: Row[] = [];
    for (const ids of chunks(boardIds, 100)) {
      const res = await fetchAll(admin, 'reference_items', ['id'], (q) => q.in('board_id', ids));
      referenceItems.push(...res.rows);
      if (res.truncated) truncated.push('reference_items');
    }
    data.reference_items = referenceItems;

    // Oceny innych osób na pracach użytkownika — bez tożsamości oceniającego.
    const workIds = ((data.community_works as Row[]) ?? []).map((w) => String(w.id));
    const received: Row[] = [];
    for (const ids of chunks(workIds, 100)) {
      const res = await fetchAll(admin, 'community_ratings', ['work_id', 'rater_id'], (q) =>
        q.in('work_id', ids).neq('rater_id', user.id)
      );
      received.push(...res.rows.map((r) => omitColumns(r, RECEIVED_RATINGS_OMIT)));
      if (res.truncated) truncated.push('community_ratings_received');
    }
    data.community_ratings_received = received;
  } catch (err) {
    logServerError(SCOPE, err);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  const now = new Date();
  const body = JSON.stringify({
    format: EXPORT_FORMAT,
    version: EXPORT_VERSION,
    exportedAt: now.toISOString(),
    account: { id: user.id, email: user.email ?? null, createdAt: user.created_at },
    truncated,
    data,
  });

  return new Response(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="${exportFilename(now)}"`,
      'Cache-Control': 'no-store',
    },
  });
}
