import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase/server';
import { logAdminAction, requireAdmin } from '@/lib/admin-server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { REQUEST_RETENTION_DAYS } from '@/lib/legal';
import { sendRequestAnswerEmail } from '@/lib/mail';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const SCOPE = 'api/admin/legal';

/** Open messages first. Answered ones past the retention period are deleted here. */
export async function GET() {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

  const admin = createServiceClient();
  const cutoff = new Date(Date.now() - REQUEST_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const { error: purgeError } = await admin
    .from('legal_requests')
    .delete()
    .neq('status', 'open')
    .lt('resolved_at', cutoff);
  if (purgeError) logServerError(`${SCOPE}:purge`, purgeError);

  const { data, error } = await admin
    .from('legal_requests')
    .select('id, kind, category, target_url, message, contact_name, contact_email, language, requester_id, status, response, created_at, resolved_at')
    .order('resolved_at', { ascending: false, nullsFirst: true })
    .order('created_at', { ascending: true })
    .limit(100);
  if (error) {
    logServerError(`${SCOPE}:GET`, error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  return NextResponse.json({ items: data ?? [] });
}

const bodySchema = z
  .object({
    id: z.string().uuid(),
    status: z.enum(['resolved', 'dismissed']),
    response: z.string().trim().min(3).max(4000),
  })
  .strict();

/** Closes a message with an answer; the sender gets it by mail. */
export async function POST(req: Request) {
  const gate = await requireAdmin();
  if (!gate.ok) return NextResponse.json({ error: gate.error }, { status: gate.status });

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  const { id, status, response } = parsed.data;

  // `status = open` in the condition: two clicks cannot send two answers.
  const { data, error } = await createServiceClient()
    .from('legal_requests')
    .update({ status, response, resolved_at: new Date().toISOString(), resolved_by: gate.userId })
    .eq('id', id)
    .eq('status', 'open')
    .select('contact_email, language')
    .maybeSingle();
  if (error) {
    logServerError(`${SCOPE}:POST`, error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
  if (!data) return NextResponse.json({ error: 'Nie znaleziono.' }, { status: 404 });

  await logAdminAction(gate.userId, 'legal_request_answer', { type: 'legal_request', id }, { status });
  if (data.contact_email) {
    try {
      await sendRequestAnswerEmail(data.contact_email, id.slice(0, 8), response, data.language);
    } catch (e) {
      logServerError(`${SCOPE}:mail`, e);
      return NextResponse.json({ ok: true, mailed: false });
    }
  }
  return NextResponse.json({ ok: true, mailed: !!data.contact_email });
}
