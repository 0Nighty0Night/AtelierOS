/**
 * Origin aplikacji do linków w mailach (potwierdzenie konta, reset hasła)
 * i przekierowań po callbacku auth.
 *
 * Najpierw `NEXT_PUBLIC_APP_URL`: nagłówki `Host` / `X-Forwarded-Host` wysyła
 * klient, więc origin zbudowany z nich da się podrobić. Bez tego atakujący
 * prosi o reset hasła ofiary z `X-Forwarded-Host: evil.example` i ofiara
 * dostaje prawdziwego maila z linkiem (i tokenem) do cudzej domeny
 * („password reset poisoning").
 *
 * Fallback z nagłówków zostaje dla dev / LAN / tunelu bez skonfigurowanego
 * adresu: Next buduje `request.url` z hosta startowego (zwykle „localhost"),
 * co przekierowałoby użytkownika na localhost.
 */
export function getOrigin(request: Request): string {
  const configured = configuredOrigin();
  if (configured) return configured;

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

/** `NEXT_PUBLIC_APP_URL` jako origin, o ile to poprawny adres http(s). */
function configuredOrigin(): string | null {
  const raw = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (!raw) return null;
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' || url.protocol === 'http:'
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

/**
 * Only allow same-site paths, never absolute URLs (prevents open redirects).
 * Resolved the way a browser does it, because browsers read `/\\host` and
 * `/<tab>/host` as another site.
 */
export function safeNext(value: string | null, fallback = '/stats'): string {
  if (!value?.startsWith('/')) return fallback;
  const base = 'http://same-site.invalid';
  try {
    return new URL(value, base).origin === base ? value : fallback;
  } catch {
    return fallback;
  }
}
