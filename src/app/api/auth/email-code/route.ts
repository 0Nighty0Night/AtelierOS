import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createAdminSupabaseClient } from '@/lib/supabase/admin';
import { sendCodeEmail } from '@/lib/mail';
import { checkRateLimit, clientIp } from '@/lib/rate-limit';
import { DEFAULT_LANGUAGE, LANGUAGES } from '@/lib/i18n/types';
import { readJson } from '@/lib/read-json';

// nodemailer needs the Node runtime.
export const runtime = 'nodejs';

const Body = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  language: z.enum(LANGUAGES).catch(DEFAULT_LANGUAGE),
});

/**
 * Mails a one-time code that both signs in and signs up. The browser then
 * exchanges it with `verifyOtp({ type: 'email' })`.
 *
 * SECURITY
 *  - For an unknown address `magiclink` creates an unconfirmed account with a
 *    random password, so the answer is the same whether or not one existed.
 *  - No password is accepted here. If someone else pre-registered the address
 *    with their own password, GoTrue drops it when the code is verified
 *    (`ClearUnconfirmedPassword`), so it cannot be used to take the account over.
 *  - Limited per IP and per address, so one inbox cannot be flooded from many IPs.
 *  - The mail has a code and no link: link scanners open links and would use up
 *    the token, and a link opens in a different browser than the in-app one.
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await readJson(req));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_email' }, { status: 400 });
  }
  const { email, language } = parsed.data;

  const byIp = checkRateLimit('authCode', clientIp(req));
  const limit = byIp.ok ? checkRateLimit('authCodeAddress', email) : byIp;
  if (!limit.ok) {
    return NextResponse.json(
      { error: 'rate_limited' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
    );
  }

  let code: string | undefined;
  try {
    const { data, error } = await createAdminSupabaseClient().auth.admin.generateLink({
      type: 'magiclink',
      email,
    });
    if (error) throw error;
    code = data.properties?.email_otp;
    if (!code) throw new Error('generateLink returned no code');
  } catch (err) {
    console.error('[email-code] generateLink failed', err);
    return NextResponse.json({ error: 'unavailable' }, { status: 500 });
  }

  try {
    await sendCodeEmail(email, code, language);
  } catch (err) {
    console.error('[email-code] sendCodeEmail failed', err);
    return NextResponse.json({ error: 'send_failed' }, { status: 502 });
  }

  return NextResponse.json({ ok: true, digits: code.length });
}
