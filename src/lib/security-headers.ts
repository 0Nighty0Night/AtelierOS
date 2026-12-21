/**
 * Response headers applied to every route (see `next.config.ts`).
 *
 * The CSP is deliberately limited to directives that cannot break the app:
 * the root layout ships an inline theme script and Next injects inline
 * hydration scripts, so a strict `script-src` needs per-request nonces
 * (all pages dynamic) and is left as a follow-up. What is enforced here
 * still blocks clickjacking, `<base>` hijacking, plugin content and forms
 * posting to foreign origins.
 */
export const CONTENT_SECURITY_POLICY = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
].join('; ');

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
