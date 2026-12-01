import 'server-only';

/**
 * Shared error helpers for API routes. Anything visible to the user must be
 * generic — we never leak database / Supabase internals over HTTP. Any
 * diagnostic detail (upstream status, SQL message, stack trace) goes to
 * `console.error` on the server only.
 */

/** Default neutral 500 message — safe to show in the UI. */
export const GENERIC_ERROR = 'Coś poszło nie tak. Spróbuj ponownie później.';

/** Generic 400 message for bodies that fail validation. */
export const INVALID_INPUT = 'Nieprawidłowe dane wejściowe.';

/** Generic 429 message. */
export const RATE_LIMITED = 'Zbyt wiele żądań. Spróbuj ponownie za chwilę.';

/* AI provider error messages -------------------------------------------- */

/** Upstream overload — mapped to HTTP 503. */
export const AI_OVERLOADED = 'Model jest przeciążony, spróbuj ponownie za chwilę.';

/** Provider-side rate limit — mapped to HTTP 429. */
export const AI_QUOTA_EXCEEDED = 'Limit dostawcy wyczerpany.';

/** Model name rejected by the provider — mapped to HTTP 404. */
export const AI_BAD_MODEL = 'Nieprawidłowa nazwa modelu.';

/** Rejected API key — mapped to HTTP 401. */
export const AI_BAD_KEY = 'Sprawdź klucz API.';

/** No provider key configured for the active provider — mapped to HTTP 400. */
export const AI_MISSING_KEY =
  'Brak klucza API dla wybranego providera. Dodaj go w Ustawieniach.';

/** Message for a 400 caused by a single bad parameter. */
export function invalidInputMessage(field: string): string {
  return `Nieprawidłowy parametr: ${field}.`;
}

interface ServerErrorLike {
  message?: unknown;
  code?: unknown;
  details?: unknown;
  hint?: unknown;
}

/**
 * Logs an error in a form a developer can actually use (scope + message)
 * without leaking a stack trace into the HTTP response. Handles Error,
 * Postgres-style { message, code, details, hint } objects, and anything else.
 */
export function logServerError(scope: string, error: unknown): void {
  if (error instanceof Error) {
    console.error(`[${scope}]`, error.message, error.stack ?? '');
    return;
  }

  if (error && typeof error === 'object') {
    const e = error as ServerErrorLike;
    const parts: string[] = [];
    if (typeof e.message === 'string' && e.message) parts.push(e.message);
    if (typeof e.code === 'string' && e.code) parts.push(`code=${e.code}`);
    if (typeof e.details === 'string' && e.details)
      parts.push(`details=${e.details}`);
    if (typeof e.hint === 'string' && e.hint) parts.push(`hint=${e.hint}`);
    console.error(`[${scope}]`, parts.join(' | ') || error);
    return;
  }

  console.error(`[${scope}]`, error);
}

/**
 * Removes occurrences of a known secret from an arbitrary string.
 *
 * Some AI providers echo the rejected API key verbatim inside their error
 * bodies. Anything derived from a provider error message therefore has to be
 * scrubbed before it reaches `console.error`. This helper is a blunt
 * substring replacement — sufficient because we always know the exact secret
 * we must never log — so it does not try to detect secrets by pattern.
 *
 * Secrets shorter than 4 characters are ignored on purpose: redacting a
 * 1-character or 2-character string would mangle unrelated diagnostics.
 */
export function redactSecret(
  text: string,
  secret: string | null | undefined
): string {
  if (!secret || secret.length < 4) return text;
  return text.split(secret).join('[REDACTED]');
}

/**
 * Best-effort extraction of an HTTP status code from an arbitrary thrown
 * value. The @google/genai SDK wraps errors inconsistently (sometimes a plain
 * Error, sometimes an object with `status`/`code`, sometimes a nested
 * `response.status` axios-style), and Groq errors carry no status at all once
 * we've parsed the JSON — so callers who *do* have a status (Groq) should
 * pass it directly to `mapAiStatusToHttp` instead of relying on this sniff.
 * Returns 0 when no plausible status can be found.
 */
export function extractHttpStatus(input: unknown): number {
  if (typeof input === 'string') {
    const m = input.match(/\b(401|403|404|429|500|503)\b/);
    return m ? Number(m[1]) : 0;
  }
  if (!input || typeof input !== 'object') return 0;

  const e = input as Record<string, unknown>;
  for (const key of ['status', 'statusCode', 'httpStatus', 'code'] as const) {
    const v = e[key];
    if (typeof v === 'number' && Number.isFinite(v) && v >= 100 && v < 600) {
      return Math.floor(v);
    }
    if (typeof v === 'string' && /^\d{3}$/.test(v)) return Number(v);
  }

  const nested = e.response;
  if (nested && typeof nested === 'object') {
    const ns = (nested as Record<string, unknown>).status;
    if (typeof ns === 'number' && Number.isFinite(ns)) return Math.floor(ns);
  }

  if (typeof e.message === 'string') {
    const m = e.message.match(/\b(401|403|404|429|500|503)\b/);
    if (m) return Number(m[1]);
  }
  return 0;
}

export interface AiMappedHttpError {
  status: 401 | 404 | 429 | 500 | 503;
  message: string;
}

/**
 * Maps a numeric provider HTTP status onto a user-safe Polish message and an
 * HTTP status for our own response. The original status is preserved where
 * the meaning is unambiguous (429 quota, 503 overload, 404 bad model), and
 * collapsed to 401 for both 401 and 403 because from the user's perspective
 * the actionable fix is the same: "check the API key".
 */
export function mapAiStatusToHttp(status: number): AiMappedHttpError {
  if (status === 503) return { status: 503, message: AI_OVERLOADED };
  if (status === 429) return { status: 429, message: AI_QUOTA_EXCEEDED };
  if (status === 404) return { status: 404, message: AI_BAD_MODEL };
  if (status === 401 || status === 403) {
    return { status: 401, message: AI_BAD_KEY };
  }
  return { status: 500, message: GENERIC_ERROR };
}
