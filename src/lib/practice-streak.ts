/**
 * Seria dni jako ciągła linia — czysta logika (#20 z BACKLOG.md).
 *
 * Backlog wprost mówi: „logika 'co się liczy jako dzień' musi być jedną
 * funkcją współdzieloną z #5 — nie duplikuj jej w komponencie". Dlatego
 * importujemy `todayIso` z `./practice` (ten sam format Y-M-D w lokalnej
 * strefie), a nie definiujemy własnego.
 *
 * Ten moduł jest CELOWO osobnym plikiem od istniejącego `./streak`.
 * Tamten `streak.ts` obsługuje „serię dni" jako stan LOKALNY
 * (`localStorage`, `bumpStreak`) i jest używany przez `profile/page.tsx`
 * (importuje `getStreakStatus` / `StreakStatus`). Mieszanie go z logiką
 * analizującą historię z bazy (`practice_sessions.date`) naruszyłoby
 * kontrakt tamtego API — dlatego oddzielny plik.
 *
 * Moduł jest niezależny od Reacta i Supabase — pokryty testem `vitest`
 * bez mocków.
 */

import { todayIso } from './practice';

/** Wynik analizy. `current` = aktualna seria, `best` = rekord wszech czasów. */
export interface StreakResult {
  current: number;
  best: number;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function parseIso(iso: string): [number, number, number] | null {
  const m = DATE_RE.exec(iso);
  if (!m) return null;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return [y, mo, d];
}

function toUtcMs(iso: string): number | null {
  const p = parseIso(iso);
  if (!p) return null;
  return Date.UTC(p[0], p[1] - 1, p[2]);
}

/** Czy `next` jest dokładnie jeden dzień po `prev` (kalendarzowo, bez DST). */
function isNextDay(prev: string, next: string): boolean {
  const a = toUtcMs(prev);
  const b = toUtcMs(next);
  if (a === null || b === null) return false;
  return b - a === 86_400_000;
}

/** Przesunięcie daty w `YYYY-MM-DD` o `days` dni (ujemne = wstecz). */
function shiftDate(iso: string, days: number): string {
  const p = parseIso(iso);
  if (!p) return iso;
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + days));
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Liczy bieżącą i najlepszą serię dni na podstawie listy dat sesji.
 *
 * Reguła „co się liczy jako dzień":
 *   • Każda UNIKALNA data (`YYYY-MM-DD`) = 1 dzień serii.
 *   • Kolejne dni muszą być PRZYLEGŁE (data + 1 dzień). Luka = reset.
 *   • `current` liczy się WSTECZ od `today`. Aktywna seria = ostatnia
 *     data jest dzisiaj ALBO wczoraj (dzień jest jeszcze „do odrobienia"
 *     przed północą). Jeśli ostatnia data jest starsza niż wczoraj →
 *     `current = 0`.
 *   • `best` to najdłuższy ciągły przebieg w CAŁEJ historii — niezależny
 *     od `today`.
 *   • Duplikaty i kolejność wejścia są neutralne — funkcja dedupikuje
 *     i sortuje.
 *
 * `today` przyjmujemy jako argument (domyślnie `todayIso()`), żeby test
 * mógł wstrzyknąć konkretny dzień bez mockowania zegara.
 */
export function streakFromDates(
  dates: ReadonlyArray<string>,
  today: string = todayIso()
): StreakResult {
  if (dates.length === 0) return { current: 0, best: 0 };

  const unique = [...new Set(dates)].sort();

  // `best` — najdłuższy ciągły przebieg w całej historii.
  let best = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i++) {
    if (isNextDay(unique[i - 1], unique[i])) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }

  // `current` — cofamy się od `today`, ewentualnie od wczoraj.
  const set = new Set(unique);
  let cursor = today;
  if (!set.has(cursor)) {
    const yesterday = shiftDate(cursor, -1);
    if (!set.has(yesterday)) return { current: 0, best };
    cursor = yesterday;
  }
  let current = 0;
  while (set.has(cursor)) {
    current += 1;
    cursor = shiftDate(cursor, -1);
  }
  return { current, best };
}
