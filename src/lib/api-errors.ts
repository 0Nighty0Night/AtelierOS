import 'server-only';

/**
 * Wspólne helpery błędów API. Komunikaty widoczne dla użytkownika muszą być
 * ogólne (nigdy nie wynosimy wnętrzności bazy/Supabase do HTTP), a szczegóły
 * diagnostyczne lądują wyłącznie w logu serwera.
 */

/** Domyślny, neutralny komunikat 500 — bezpieczny do pokazania w UI. */
export const GENERIC_ERROR = 'Coś poszło nie tak. Spróbuj ponownie później.';

/** Komunikat 400 dla nieprawidłowego parametru wejściowego. */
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
 * Loguje błąd w formacie zrozumiałym dla developera (scope + message),
 * bez wyciekania stack trace do odpowiedzi HTTP. Obsługuje Error, obiekty
 * Postgresa (message/code/details/hint) i cokolwiek innego.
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
