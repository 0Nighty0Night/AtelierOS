/**
 * Response headers applied to every route (see `next.config.ts`).
 *
 * This static CSP covers what the middleware skips (files, service worker).
 * Pages and API get the full policy from `pageCsp()`, set in the middleware
 * with a fresh nonce for every request.
 */
export const CONTENT_SECURITY_POLICY = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join('; ');

/**
 * Full policy for one page load. Only scripts carrying the nonce run, so
 * injected markup cannot execute code. Styles stay inline-friendly because
 * React writes `style=` attributes; pictures may come from any https host
 * (avatars, reference boards).
 */
export function pageCsp(nonce: string, { supabaseUrl = '', dev = false } = {}): string {
  const supabase = supabaseUrl ? `${supabaseUrl} ${supabaseUrl.replace(/^http/, 'ws')}` : '';
  return [
    CONTENT_SECURITY_POLICY,
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    `connect-src 'self' data: blob: ${supabase}${dev ? ' ws:' : ''}`.trimEnd(),
    "media-src 'self' data: blob:",
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "frame-src 'none'",
  ].join('; ');
}

export const SECURITY_HEADERS: { key: string; value: string }[] = [
  { key: 'Content-Security-Policy', value: CONTENT_SECURITY_POLICY },
  // Browsers ignore HSTS on plain http, so local dev is unaffected.
  // No includeSubDomains/preload: other subdomains are not ours to pin.
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  // Camera is used by the in-app capture; everything else is off.
  {
    key: 'Permissions-Policy',
    value: 'camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
];
