/**
 * Okno zmiany wariantu konta (Mentor <-> Community): najwyżej raz na 7 dni.
 * Czysta logika — używa jej POST /api/settings/workspace i UI ustawień.
 * Źródłem prawdy jest warunek w UPDATE (migracja 0045); ta funkcja
 * liczy to samo po stronie aplikacji, żeby zwrócić 429 z datą.
 */

export const WORKSPACE_SWITCH_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;

function toTime(value: Date | string | null | undefined): number | null {
  if (value == null) return null;
  const t = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(t) ? t : null;
}

/**
 * Najwcześniejsza chwila następnej zmiany albo `null`, gdy użytkownik
 * jeszcze nigdy nie zmieniał wariantu (może zmienić od razu).
 */
export function nextChangeAt(changedAt: Date | string | null | undefined): Date | null {
  const t = toTime(changedAt);
  return t === null ? null : new Date(t + WORKSPACE_SWITCH_COOLDOWN_MS);
}

/** Czy w chwili `now` wolno już zmienić wariant. */
export function canSwitch(
  changedAt: Date | string | null | undefined,
  now: Date = new Date()
): boolean {
  const next = nextChangeAt(changedAt);
  return next === null || now.getTime() >= next.getTime();
}

/**
 * Granica dla warunku w bazie: zmiana jest dozwolona, gdy
 * `workspace_mode_changed_at IS NULL OR workspace_mode_changed_at <= cutoff`.
 */
export function switchCutoff(now: Date = new Date()): Date {
  return new Date(now.getTime() - WORKSPACE_SWITCH_COOLDOWN_MS);
}
