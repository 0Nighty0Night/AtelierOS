/**
 * Next.js builds `request.url` from the hostname the server was started with
 * (usually "localhost"), not from the Host header. Behind a LAN address, a
 * tunnel or a reverse proxy that would redirect users to localhost, so we
 * rebuild the origin from the headers the browser/proxy actually sent.
 */
export function getOrigin(request: Request): string {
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
export function safeNext(value: string | null): string {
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
