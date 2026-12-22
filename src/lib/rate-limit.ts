/**
 * In-memory sliding-window rate limiter.
 *
 * IMPORTANT — SCOPE OF CORRECTNESS
 * State lives in a module-level Map, i.e. per Node process. That is correct
 * and cheap for a single-server deployment (which is what this app runs on
 * today: `next start` behind nothing). If this app is ever scaled to multiple
 * instances, this limiter must move to a shared store (Redis / Postgres).
 * Do not swap it out silently for a "lighter" version — the correctness
 * guarantee above is the whole point.
 *
 * Two families of scopes live here:
 *   - per authenticated user id (chat, posts, comments, ...),
 *   - per client IP (`auth*`) for the public, unauthenticated endpoints in
 *     `src/app/api/auth/`. IP keying is spoofable via `x-forwarded-for`, so
 *     these buckets are a brake against accidental floods, not a security
 *     boundary — Supabase-side throttles are the real defence there.
 *
 * The module is deliberately dependency-free (no `next/server`, no
 * `server-only`) so unit tests can import it in plain Node without pulling
 * the Next framework.
 */

export interface RateLimitPolicy {
  windowMs: number;
  max: number;
}

export interface RateLimitRule {
  policies: readonly RateLimitPolicy[];
}

interface RateLimitsMap {
  chat: RateLimitRule;
  posts: RateLimitRule;
  gallery: RateLimitRule;
  comments: RateLimitRule;
  messages: RateLimitRule;
  friendRequests: RateLimitRule;
  thoughts: RateLimitRule;
  aiKeys: RateLimitRule;
  likes: RateLimitRule;
  reports: RateLimitRule;
  communityWorks: RateLimitRule;
  communityRate: RateLimitRule;
  workNotes: RateLimitRule;
  /** `POST /api/contests/[slug]/entries` — zgłoszenie pracy do konkursu. */
  contestEntries: RateLimitRule;
  /** `POST|DELETE /api/contests/entries/[id]/vote` — gwiazdki w konkursie. */
  contestVotes: RateLimitRule;
  /** `GET /api/settings/export` — eksport danych konta. */
  accountExport: RateLimitRule;
  /** `POST /api/settings/delete-account` — usunięcie konta. */
  accountDelete: RateLimitRule;
  /** `POST /api/auth/email-code` — keyed per IP. */
  authCode: RateLimitRule;
  /** `POST /api/auth/email-code` — keyed per e-mail address. */
  authCodeAddress: RateLimitRule;
  /** `POST /api/auth/forgot-password` — keyed per IP. */
  authForgot: RateLimitRule;
  declaration: RateLimitRule;
  contact: RateLimitRule;
  contactAddress: RateLimitRule;
}

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Shared window for every auth endpoint. */
const AUTH_WINDOW = 10 * MINUTE;

/**
 * Values are the contract agreed in the security-hardening checklist — do not
 * loosen one without a matching review.
 */
export const RATE_LIMITS: RateLimitsMap = {
  chat: {
    policies: [
      { windowMs: 10 * MINUTE, max: 20 },
      { windowMs: DAY, max: 200 },
    ],
  },
  posts: { policies: [{ windowMs: HOUR, max: 20 }] },
  /**
   * `POST /api/gallery` — zapis zdjęcia do galerii. Wyższy limit niż
   * `posts`, bo galeria zbiera po jednym wierszu na każdą wysłaną pracę
   * (również WIP-y, które nie trafiają do feedu), a praca nad serią
   * szkiców potrafi wygenerować kilkanaście zdjęć w jednej sesji.
   * Wartość 30/h pochodzi z roadmapy (PR-S4); nie luzujemy jej bez review.
   */
  gallery: { policies: [{ windowMs: HOUR, max: 30 }] },
  comments: { policies: [{ windowMs: HOUR, max: 60 }] },
  messages: { policies: [{ windowMs: HOUR, max: 100 }] },
  friendRequests: { policies: [{ windowMs: HOUR, max: 30 }] },
  thoughts: { policies: [{ windowMs: HOUR, max: 20 }] },
  /**
   * Saving / clearing an AI provider key. Deliberately tight: the key is
   * encrypted and written to `profiles`, so a legitimate user needs a
   * handful of calls, never a stream.
   */
  aiKeys: { policies: [{ windowMs: HOUR, max: 10 }] },
  /**
   * Like/unlike is a toggle hit on every tap; the cap is generous on purpose
   * and only exists to stop scripted hammering.
   */
  likes: { policies: [{ windowMs: HOUR, max: 120 }] },
  /** Udostępnienie pracy do krytyki (plan §16.2). */
  communityWorks: { policies: [{ windowMs: HOUR, max: 20 }] },
  /** Ocena pracy — 6 liczb + krytyka; 25/h jak w planie §14.3. */
  communityRate: { policies: [{ windowMs: HOUR, max: 25 }] },
  /** Adnotacje na marginesie (#13). */
  workNotes: { policies: [{ windowMs: HOUR, max: 60 }] },
  /** Jedna praca na konkurs, ale wycofanie i ponowne wysłanie bywa potrzebne. */
  contestEntries: { policies: [{ windowMs: HOUR, max: 10 }] },
  /** Przeglądanie galerii i klikanie gwiazdek — hojnie, tylko hamulec na skrypty. */
  contestVotes: { policies: [{ windowMs: HOUR, max: 200 }] },
  /** Eksport składa wszystkie dane konta w pamięci — kilka razy na godzinę wystarczy. */
  accountExport: { policies: [{ windowMs: HOUR, max: 5 }] },
  /** Usunięcie konta; limit chroni przed zgadywaniem adresu w potwierdzeniu. */
  accountDelete: { policies: [{ windowMs: HOUR, max: 5 }] },
  /** Zgłoszenia treści — jedno na post na osobę, więc 20/h to dużo. */
  reports: { policies: [{ windowMs: HOUR, max: 20 }] },
  /** Sends mail and may create an account — the most expensive public action. */
  authCode: { policies: [{ windowMs: AUTH_WINDOW, max: 5 }] },
  /** Stops one inbox from being flooded from many IPs. */
  authCodeAddress: { policies: [{ windowMs: AUTH_WINDOW, max: 3 }, { windowMs: DAY, max: 15 }] },
  /** Password-reset mail; same reasoning as resend. */
  authForgot: { policies: [{ windowMs: AUTH_WINDOW, max: 3 }] },
  /** Birth date and terms; a handful of corrections, never a stream. */
  declaration: { policies: [{ windowMs: HOUR, max: 10 }] },
  /** Public contact form, per IP. Each call stores a row and may send mail. */
  contact: { policies: [{ windowMs: HOUR, max: 5 }, { windowMs: DAY, max: 15 }] },
  /** Confirmation mails to one address, so the form cannot be used to flood somebody. */
  contactAddress: { policies: [{ windowMs: DAY, max: 3 }] },
};

export type RateLimitScope = keyof RateLimitsMap;

export interface RateLimitResult {
  ok: boolean;
  /** Only meaningful when `ok === false`. Whole seconds, minimum 1. */
  retryAfterSeconds: number;
  /** Tightest policy cap that allowed (or blocked) the call. */
  limit: number;
  /** Remaining capacity on the tightest policy after this call. */
  remaining: number;
}

const buckets = new Map<string, number[]>();

function bucketKey(scope: RateLimitScope, identity: string): string {
  return `${scope}:${identity}`;
}

/**
 * Records an attempt for (scope, identity) and reports whether it should be
 * allowed. `now` is injectable for deterministic unit tests.
 */
export function checkRateLimit(
  scope: RateLimitScope,
  identity: string,
  now: number = Date.now()
): RateLimitResult {
  const rule = RATE_LIMITS[scope];
  const key = bucketKey(scope, identity);

  const widestWindowMs = rule.policies.reduce(
    (acc, p) => Math.max(acc, p.windowMs),
    0
  );

  const existing = buckets.get(key) ?? [];
  // Drop entries that cannot influence any policy any more.
  const purged = existing.filter((t) => t > now - widestWindowMs);

  let retryAfterMs = 0;
  let limitingLimit = 0;
  let limiting = false;
  let tightestRemaining = Number.POSITIVE_INFINITY;
  let tightestLimit = Number.POSITIVE_INFINITY;

  for (const policy of rule.policies) {
    const windowStart = now - policy.windowMs;
    // Count only entries strictly newer than the window start so that an
    // entry exactly at the boundary is already considered expired.
    let inWindow = 0;
    for (const t of purged) {
      if (t > windowStart) inWindow++;
    }

    if (inWindow >= policy.max) {
      limiting = true;
      // The oldest entry inside the window is the first one that will fall
      // off; its eviction time is the earliest retry moment.
      for (const t of purged) {
        if (t > windowStart) {
          const waitMs = t + policy.windowMs - now;
          if (waitMs > retryAfterMs) {
            retryAfterMs = waitMs;
            limitingLimit = policy.max;
          }
          break;
        }
      }
    } else {
      const rem = policy.max - inWindow;
      if (rem < tightestRemaining) tightestRemaining = rem;
    }
    if (policy.max < tightestLimit) tightestLimit = policy.max;
  }

  if (limiting) {
    buckets.set(key, purged);
    return {
      ok: false,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
      limit: limitingLimit || tightestLimit,
      remaining: 0,
    };
  }

  purged.push(now);
  buckets.set(key, purged);

  return {
    ok: true,
    retryAfterSeconds: 0,
    limit: Number.isFinite(tightestLimit) ? tightestLimit : 0,
    remaining:
      tightestRemaining === Number.POSITIVE_INFINITY
        ? 0
        : Math.max(0, tightestRemaining - 1),
  };
}

/**
 * Best-effort client address, used for the `auth*` scopes.
 *
 * Production runs behind Cloudflare (Tunnel) -> nginx -> Next. Cloudflare
 * always overwrites `CF-Connecting-IP` with the real peer address, so it is
 * the only header a caller cannot forge while the origin is reachable only
 * through the tunnel. `X-Forwarded-For` is NOT trustworthy: Cloudflare
 * appends to whatever the caller sent, so its FIRST value is attacker
 * controlled - keying on it let one script rotate fake IPs and bypass the
 * register / resend / forgot-password limits (mail bombing).
 *
 * Fallbacks (local dev, other proxies): the LAST `X-Forwarded-For` hop,
 * which is the one appended by the nearest proxy, then `X-Real-IP`.
 */
export function clientIp(req: Request): string {
  const cf = req.headers.get('cf-connecting-ip')?.trim();
  if (cf) return cf;
  const xff = req.headers
    .get('x-forwarded-for')
    ?.split(',')
    .map((part) => part.trim())
    .filter(Boolean);
  if (xff && xff.length > 0) return xff[xff.length - 1];
  return req.headers.get('x-real-ip')?.trim() || 'unknown';
}

/** Test-only hook — clears all buckets between test cases. */
export function __resetRateLimitForTests(): void {
  buckets.clear();
}
