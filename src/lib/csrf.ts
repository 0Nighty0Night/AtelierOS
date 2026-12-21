/**
 * Cross-site request guard for state-changing API calls.
 *
 * Auth lives in cookies, so without this any site could make a logged-in
 * visitor's browser POST to `/api/*` (SameSite=Lax blocks most of it today,
 * but not same-site subdomains or older browsers). Browsers always send
 * `Origin` on cross-origin POST/PUT/PATCH/DELETE, and `Sec-Fetch-Site` on
 * every request, so a mismatch there means "another site sent this".
 * Requests without either header (curl, server-to-server) are not browser
 * CSRF and pass through to the normal auth checks.
 */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export interface CsrfRequest {
  method: string;
  pathname: string;
  headers: Headers;
}

function originOf(value: string | undefined | null): string | null {
  if (!value) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

/** Origins this deployment answers on: configured app URL + the request host. */
export function allowedOrigins(headers: Headers, appUrl = process.env.NEXT_PUBLIC_APP_URL): Set<string> {
  const out = new Set<string>();
  const configured = originOf(appUrl);
  if (configured) out.add(configured);
  const host = headers.get('x-forwarded-host')?.split(',')[0]?.trim() || headers.get('host');
  if (host) {
    const proto = headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
    for (const scheme of proto ? [proto] : ['https', 'http']) {
      const origin = originOf(`${scheme}://${host}`);
      if (origin) out.add(origin);
    }
  }
  return out;
}

export function isCrossSiteMutation(req: CsrfRequest, appUrl?: string): boolean {
  if (SAFE_METHODS.has(req.method.toUpperCase())) return false;
  if (!req.pathname.startsWith('/api/')) return false;

  const fetchSite = req.headers.get('sec-fetch-site');
  if (fetchSite === 'cross-site') return true;

  const origin = req.headers.get('origin');
  if (!origin) return false;
  if (origin === 'null') return true; // sandboxed iframes, data: URLs
  const normalized = originOf(origin);
  if (!normalized) return true;
  return !allowedOrigins(req.headers, appUrl).has(normalized);
}
