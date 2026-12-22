import { NextResponse } from 'next/server';
import { z } from 'zod';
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

const UNIQUE_VIOLATION = '23505';
const FK_VIOLATION = '23503';

const reportSchema = z.object({
  postId: uuidSchema,
  reason: z.string().trim().max(500).optional(),
});

/**
 * POST /api/reports — zgłoszenie posta do moderacji (PR-S2).
 * Kolejność jak w pozostałych zapisach: auth → ban-check → rate-limit → walidacja.
 * Ponowne zgłoszenie tego samego posta = sukces (unikat w bazie).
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

  const banned = await accountBlockResponse(admin, user.id);
  if (banned) return banned;

  const limitResult = checkRateLimit('reports', user.id);
  if (!limitResult.ok) {
    return rateLimitResponse(limitResult);
  }

  const parsed = reportSchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json(
      { error: invalidInputMessage('postId') },
      { status: 400 }
    );
  }

  const { error } = await admin.from('reports').insert({
    post_id: parsed.data.postId,
    reporter_id: user.id,
    reason: parsed.data.reason || null,
  });

  const code = (error as { code?: string } | null)?.code;
  if (code === FK_VIOLATION) {
    return NextResponse.json(
      { error: 'Nie ma takiego posta.' },
      { status: 404 }
    );
  }
  if (error && code !== UNIQUE_VIOLATION) {
    logServerError('api/reports:POST', error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  return NextResponse.json({ ok: true }, { status: 201 });
}
