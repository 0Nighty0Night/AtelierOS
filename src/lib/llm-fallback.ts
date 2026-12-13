/**
 * Niezawodne wywołania mentora AI: timeout na każde podejście, ponowienia
 * tylko dla błędów przejściowych (429/5xx/529/sieć/timeout) z wykładniczym
 * backoffem i jitterem, `retry-after` szanowane, a po wyczerpaniu ponowień —
 * następny model z listy.
 *
 * Kolejność ustala `/api/chat`: model użytkownika → tańszy model tego samego
 * dostawcy → drugi dostawca (jeśli użytkownik ma do niego klucz).
 *
 * Błąd nieprzejściowy (400/401/403/404) na modelu użytkownika kończy od razu —
 * zły klucz czy model to sprawa do naprawienia w Ustawieniach, nie powód,
 * żeby po cichu przejść do innego dostawcy. Ten sam błąd na zapasowym
 * modelu (np. brak obsługi obrazów) tylko go pomija.
 */

export type LlmProvider = 'gemini' | 'groq';

export interface LlmAttempt {
  provider: LlmProvider;
  model: string;
  /** Rzuca `LlmError` (albo dowolny błąd sieci) przy niepowodzeniu. */
  run: (signal: AbortSignal) => Promise<string>;
}

export class LlmError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterMs?: number
  ) {
    super(message);
    this.name = 'LlmError';
  }
}

export interface FallbackOptions {
  /** Limit jednego podejścia. */
  timeoutMs?: number;
  /** Limit całego żądania (wszystkie modele i ponowienia razem). */
  budgetMs?: number;
  /** Ponowienia na model (łącznie prób = retries + 1). */
  retries?: number;
  baseDelayMs?: number;
  maxDelayMs?: number;
  sleep?: (ms: number) => Promise<void>;
  random?: () => number;
  now?: () => number;
  log?: (event: FallbackLogEvent) => void;
}

export type FallbackLogEvent =
  | { type: 'retry'; provider: LlmProvider; model: string; status: number; delayMs: number; try: number }
  | { type: 'fallback'; from: string; to: string; status: number }
  | { type: 'answered'; provider: LlmProvider; model: string; fallbacks: number };

export interface FallbackResult {
  text: string;
  provider: LlmProvider;
  model: string;
  fallbacks: number;
}

const RETRYABLE = new Set([408, 429, 500, 502, 503, 504, 529]);
/** Status umowny dla timeoutu i błędu sieci (brak odpowiedzi HTTP). */
export const NETWORK_STATUS = 0;

export function statusOf(err: unknown): number {
  if (err instanceof LlmError) return err.status;
  return NETWORK_STATUS;
}

export function isRetryable(status: number): boolean {
  return status === NETWORK_STATUS || RETRYABLE.has(status);
}

/** `retry-after`: sekundy albo data HTTP → milisekundy (undefined, gdy brak/nieczytelne). */
export function parseRetryAfter(value: string | null | undefined, now = Date.now()): number | undefined {
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
  const at = Date.parse(value);
  return Number.isNaN(at) ? undefined : Math.max(0, at - now);
}

/** Wykładniczy backoff z pełnym jitterem; `retry-after` ma pierwszeństwo. */
export function backoffDelay(
  tryIndex: number,
  opts: { baseDelayMs: number; maxDelayMs: number; random: () => number },
  retryAfterMs?: number
): number {
  if (retryAfterMs !== undefined) return Math.min(retryAfterMs, opts.maxDelayMs);
  const cap = Math.min(opts.maxDelayMs, opts.baseDelayMs * 2 ** tryIndex);
  return Math.round(cap / 2 + (cap / 2) * opts.random());
}

export async function callWithFallback(
  attempts: LlmAttempt[],
  options: FallbackOptions = {}
): Promise<FallbackResult> {
  const {
    timeoutMs = 45_000,
    budgetMs = 120_000,
    retries = 2,
    baseDelayMs = 600,
    maxDelayMs = 8_000,
    sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
    random = Math.random,
    now = Date.now,
    log = () => {},
  } = options;

  if (attempts.length === 0) throw new LlmError('Brak modeli do wywołania.', 400);

  const deadline = now() + budgetMs;
  let primaryError: unknown = null;

  for (let a = 0; a < attempts.length; a++) {
    const attempt = attempts[a];
    let lastError: unknown = null;

    for (let t = 0; t <= retries; t++) {
      const remaining = deadline - now();
      if (remaining <= 0) break;
      try {
        const text = await attempt.run(AbortSignal.timeout(Math.min(timeoutMs, remaining)));
        log({ type: 'answered', provider: attempt.provider, model: attempt.model, fallbacks: a });
        return { text, provider: attempt.provider, model: attempt.model, fallbacks: a };
      } catch (err) {
        lastError = err;
        const status = statusOf(err);
        if (!isRetryable(status) || t === retries) break;
        const delay = backoffDelay(t, { baseDelayMs, maxDelayMs, random }, err instanceof LlmError ? err.retryAfterMs : undefined);
        if (now() + delay >= deadline) break;
        log({ type: 'retry', provider: attempt.provider, model: attempt.model, status, delayMs: delay, try: t + 1 });
        await sleep(delay);
      }
    }

    if (a === 0) {
      primaryError = lastError;
      // Zły klucz / model / żądanie u użytkownika — nie maskujemy innym dostawcą.
      if (!isRetryable(statusOf(lastError))) throw lastError;
    }
    const next = attempts[a + 1];
    if (next && deadline - now() > 0) {
      log({
        type: 'fallback',
        from: `${attempt.provider}:${attempt.model}`,
        to: `${next.provider}:${next.model}`,
        status: statusOf(lastError),
      });
    }
  }

  // Wszystko zawiodło — zgłaszamy błąd modelu użytkownika, bo to ten, który zna.
  throw primaryError;
}
