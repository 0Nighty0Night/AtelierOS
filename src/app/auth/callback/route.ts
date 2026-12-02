import { NextResponse } from 'next/server';
import { createServerSupabaseClient } from '@/lib/supabase/server';

/**
 * Next.js builds `request.url` from the hostname the server was started with
 * (usually "localhost"), not from the Host header. Behind a LAN address, a
 * tunnel or a reverse proxy that would redirect users to localhost, so we
 * rebuild the origin from the headers the browser/proxy actually sent.
 */
function getOrigin(request: Request): string {
  const url = new URL(request.url);
  const first = (value: string | null) => value?.split(',')[0]?.trim() || null;
  const host =
  first(request.headers.get('x-forwarded-host')) ??
  first(request.headers.get('host')) ??
  url.host;
  const proto =
  first(request.headers.get('x-forwarded-proto')) ??
  url.protocol.replace(':', '');
  return `${proto}://${host}`;
}

/** Only allow same-site paths, never absolute URLs (prevents open redirects). */
function safeNext(value: string | null): string {
  if (
    !value ||
    !value.startsWith('/') ||
    value.startsWith('//') ||
    value.startsWith('/\\')
  ) {
    return '/stats';
  }
  return value;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = getOrigin(request);
  const code = searchParams.get('code');
  const token_hash = searchParams.get('token_hash');
  const type = searchParams.get('type');
  const next = safeNext(searchParams.get('next'));

  const supabase = await createServerSupabaseClient();

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  } else if (token_hash && type) {
    const { error } = await supabase.auth.verifyOtp({
      type: type as 'signup' | 'recovery' | 'invite' | 'magiclink' | 'email',
      token_hash,
    });
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }

  return NextResponse.redirect(`${origin}/login?error=auth`);
}
