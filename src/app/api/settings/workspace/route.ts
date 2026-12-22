import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { accountBlockResponse } from '@/lib/ban-check';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { isWorkspaceMode } from '@/lib/workspace';
import { canSwitch, nextChangeAt, switchCutoff } from '@/lib/workspace-switch';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const bodySchema = z.object({ mode: z.enum(['mentor', 'community']) });

const SCOPE = 'api/settings/workspace:POST';

/**
 * Zmiana wariantu konta w Ustawieniach (migracja 0045), najwyżej raz na 7 dni.
 * Postęp (umiejętności, prace, rangi, streak) zostaje — zmienia się tylko
 * `workspace_mode`. Przejście na Community czyści klucze AI, jak onboarding.
 *
 * 401 — nie zalogowany; 409 — brak pierwszego wyboru, ten sam tryb albo
 * równoległa zmiana; 429 — przed upływem 7 dni (`nextChangeAt` w ISO).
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

  const limit = checkRateLimit('aiKeys', user.id);
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  }
  const { mode } = parsed.data;
  if (mode === 'mentor') {
    const minor = await accountBlockResponse(admin, user.id, { adultsOnly: true });
    if (minor) return minor;
  }

  const existing = await admin
    .from('profiles')
    .select('workspace_mode, workspace_mode_changed_at')
    .eq('id', user.id)
    .maybeSingle();
  if (existing.error) {
    logServerError(SCOPE, existing.error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  const current = existing.data?.workspace_mode;
  if (!isWorkspaceMode(current)) {
    return NextResponse.json({ error: 'Najpierw wybierz atelier.' }, { status: 409 });
  }
  if (current === mode) {
    return NextResponse.json({ error: 'To atelier jest już wybrane.' }, { status: 409 });
  }

  const now = new Date();
  const changedAt = (existing.data?.workspace_mode_changed_at as string | null) ?? null;
  if (!canSwitch(changedAt, now)) {
    const next = nextChangeAt(changedAt) as Date;
    const retryAfter = Math.max(1, Math.ceil((next.getTime() - now.getTime()) / 1000));
    return NextResponse.json(
      { error: 'Atelier można zmienić raz na 7 dni.', nextChangeAt: next.toISOString() },
      { status: 429, headers: { 'Retry-After': String(retryAfter) } }
    );
  }

  const nowIso = now.toISOString();
  const patch: Record<string, unknown> = {
    workspace_mode: mode,
    workspace_mode_changed_at: nowIso,
  };
  if (mode === 'community') {
    patch.gemini_api_key_encrypted = null;
    patch.groq_api_key_encrypted = null;
  }

  // Jeden UPDATE z warunkiem na starym trybie i oknie 7 dni: dwa równoległe
  // żądania nie przełączą trybu dwa razy ani nie obejdą limitu.
  const cutoffIso = switchCutoff(now).toISOString();
  const { data: updated, error } = await admin
    .from('profiles')
    .update(patch)
    .eq('id', user.id)
    .eq('workspace_mode', current)
    .or(`workspace_mode_changed_at.is.null,workspace_mode_changed_at.lte."${cutoffIso}"`)
    .select('id');

  if (error) {
    logServerError(SCOPE, error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (!updated || updated.length === 0) {
    return NextResponse.json(
      { error: 'Atelier zmieniło się w międzyczasie. Odśwież stronę.' },
      { status: 409 }
    );
  }

  return NextResponse.json({ mode, nextChangeAt: (nextChangeAt(nowIso) as Date).toISOString() });
}
