import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createServerSupabaseClient, createServiceClient } from '@/lib/supabase/server';
import { GENERIC_ERROR, INVALID_INPUT, logServerError } from '@/lib/api-errors';
import { getServerLanguage } from '@/lib/i18n/server';
import { OPERATOR, REQUEST_CATEGORIES, REQUEST_KINDS } from '@/lib/legal';
import { sendRequestAlert, sendRequestReceivedEmail } from '@/lib/mail';
import { checkRateLimit, clientIp } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const SCOPE = 'api/contact:POST';

const bodySchema = z
  .object({
    kind: z.enum(REQUEST_KINDS),
    category: z.enum(REQUEST_CATEGORIES).optional(),
    targetUrl: z.string().trim().min(1).max(1000).optional(),
    message: z.string().trim().min(10).max(4000),
    name: z.string().trim().min(1).max(120).optional(),
    email: z.string().trim().email().max(254).optional(),
    goodFaith: z.boolean().optional(),
  })
  .strict()
  .superRefine((v, ctx) => {
    // DSA art. 16(2): location, explanation, name and e-mail (not needed when
    // a crime against a child is reported) and a good-faith statement.
    if (v.kind !== 'content') return;
    const contactOk = v.category === 'child_safety' || (v.name && v.email);
    if (!v.category || !v.targetUrl || !v.goodFaith || !contactOk) {
      ctx.addIssue({ code: 'custom', message: 'incomplete notice' });
    }
  });

/**
 * Public contact point: reports of illegal content, appeals, complaints and
 * data requests. Open without an account and also to banned users, so there
 * is deliberately no account gate here; the per-IP limit stops floods.
 */
export async function POST(req: Request) {
  const limit = checkRateLimit('contact', clientIp(req));
  if (!limit.ok) return rateLimitResponse(limit);

  const parsed = bodySchema.safeParse(await readJson(req));
  if (!parsed.success) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
  const { kind, category, targetUrl, message, name } = parsed.data;

  const supabase = await createServerSupabaseClient();
  const { data: auth } = await supabase.auth.getUser();
  const anonymousReport = kind === 'content' && category === 'child_safety' && !parsed.data.email;
  const email = parsed.data.email ?? (anonymousReport ? undefined : auth.user?.email);
  // Without an address there is nowhere to send the answer.
  if (!email && !anonymousReport) return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });

  const language = await getServerLanguage();
  const { data, error } = await createServiceClient()
    .from('legal_requests')
    .insert({
      kind,
      category: kind === 'content' ? category : null,
      target_url: targetUrl ?? null,
      message,
      contact_name: name ?? null,
      contact_email: email ?? null,
      language,
      requester_id: anonymousReport ? null : (auth.user?.id ?? null),
    })
    .select('id')
    .single();
  if (error) {
    logServerError(SCOPE, error);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }

  // The message is stored; mail is a courtesy and must not fail the request.
  const reference = String(data.id).slice(0, 8);
  const mails: Promise<unknown>[] = [];
  if (email && checkRateLimit('contactAddress', email.toLowerCase()).ok) {
    mails.push(sendRequestReceivedEmail(email, reference, language));
  }
  if (OPERATOR.email) mails.push(sendRequestAlert(OPERATOR.email, reference, kind));
  for (const r of await Promise.allSettled(mails)) {
    if (r.status === 'rejected') logServerError(`${SCOPE}:mail`, r.reason);
  }

  return NextResponse.json({ ok: true, reference }, { status: 201 });
}
