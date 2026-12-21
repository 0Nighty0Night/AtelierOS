import { NextRequest, NextResponse } from 'next/server';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid, requireAdmin } from '@/lib/admin-server';
import { INVALID_INPUT } from '@/lib/api-errors';
import {
  CONTEST_COLUMNS,
  contestBoard,
  hydrateEntries,
  viewOptions,
  type ContestRow,
} from '@/lib/contests-server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const PAGE_MAX = 48;

/**
 * Moderacja: wszystkie zgłoszenia konkursu (także zdyskwalifikowane) w
 * kolejności rankingu, z autorem, wynikiem i progiem — niezależnie od
 * „głosowania w ciemno” czy anonimowości. `?offset&limit`.
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });
  const { id } = await ctx.params;
  if (!isUuid(id)) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const url = new URL(req.url);
  const offset = Math.max(0, Number(url.searchParams.get('offset')) || 0);
  const limit = Math.min(PAGE_MAX, Math.max(1, Number(url.searchParams.get('limit')) || 24));

  const db = createServiceClient();
  const { data } = await db.from('contests').select(CONTEST_COLUMNS).eq('id', id).maybeSingle();
  const row = data as unknown as ContestRow | null;
  if (!row) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  const board = await contestBoard(db, row);
  const viewer = { id: gate.userId, isAdmin: true, joinedAt: null };
  const { state, hydrate } = viewOptions(row, viewer, board.validCount);
  const ordered = board.sortTop();
  const ids = ordered.slice(offset, offset + limit).map((r) => r.entry_id);
  const entries = await hydrateEntries(db, ids, board.byId, board.standings, {
    ...hydrate,
    markWinners: state !== 'void',
  });
  return NextResponse.json({
    entries,
    state,
    total: ordered.length,
    valid: board.validCount,
    eligible: [...board.standings.values()].filter((s) => s.eligible).length,
    nextOffset: offset + limit < ordered.length ? offset + limit : null,
  });
}
