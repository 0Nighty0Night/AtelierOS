/**
 * Czysta logika wyzwań 30-dniowych (backlog #9).
 *
 * Cała arytmetyka czasu, walidacja „czy dzień jest odhaczalny" i wyliczanie
 * serii żyją tutaj — komponenty tylko renderują wynik. Dzięki temu:
 *  - `currentStreak` może współdzielić #20 („seria dni jako ciągła linia"),
 *  - warunki `today / future / done` nie są duplikowane w JSX-ie,
 *  - całość pokrywa `vitest` bez sięgania do DOM-u.
 *
 * Daty trzymamy jako stringi ISO 'YYYY-MM-DD' — porównują się leksykograficznie
 * jak chronologicznie, więc nie potrzeba Date do porównań.
 */

export interface ChallengeSummary {
  id: string;
  slug: string;
  days: number;
  /** ISO 'YYYY-MM-DD' — dzień 1 wyzwania. */
  startsAt: string;
  active: boolean;
  /** Numery dni odhaczonych przez bieżącego użytkownika (1..days). */
  doneDays: number[];
}

export type CalendarCellState =
  | 'past-done'
  | 'past-open'
  | 'today-done'
  | 'today-open'
  | 'future';

export interface CalendarCell {
  day: number;
  /** ISO 'YYYY-MM-DD' — data kalendarzowa tego dnia wyzwania. */
  date: string;
  state: CalendarCellState;
  /** Czy użytkownik może teraz kliknąć (toggle). */
  canToggle: boolean;
  isToday: boolean;
}

function toUtcDate(iso: string): Date {
  // Rozbijamy ręcznie — `new Date('YYYY-MM-DD')` w ES jest traktowane jako
  // UTC, ale nie każda implementacja się tego trzyma.
  const [y, m, d] = iso.split('-').map((n) => Number.parseInt(n, 10));
  return new Date(Date.UTC(y || 1970, (m || 1) - 1, d || 1));
}

function formatUtcDate(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Dodaje `offset` dni do daty ISO 'YYYY-MM-DD', działając w UTC. */
export function addDays(iso: string, offset: number): string {
  const d = toUtcDate(iso);
  d.setUTCDate(d.getUTCDate() + offset);
  return formatUtcDate(d);
}

/**
 * Czy dzień `day` (1..days) wypada dziś lub wcześniej?
 *
 * Backlog dopuszcza retroaktywne odhaczanie dni w oknie startu, ale nie
 * pozwala odhaczyć „przyszłości". `startsAt + (day - 1) <= today` załatwia
 * jedno i drugie — gdy `today` < `startsAt`, wszystko jest zamknięte.
 */
export function isDayReachable(
  day: number,
  days: number,
  startsAt: string,
  today: string
): boolean {
  if (!Number.isInteger(day) || day < 1 || day > days) return false;
  const target = addDays(startsAt, day - 1);
  return target <= today;
}

/**
 * Najdłuższy ciąg kolejnych, odhaczonych dni (1,2,3…). Duplikaty i wartości
 * niecałkowite / ≤ 0 są pomijane — odpowiadają bowiem „stemplom", których
 * i tak nie da się zapisać w bazie (CHECK + PK).
 *
 * Współdzielone z #20 klasy `streakFromDates` — nie duplikować tej logiki
 * w komponencie.
 */
export function currentStreak(doneDays: number[]): number {
  const unique = Array.from(
    new Set(doneDays.filter((d) => Number.isInteger(d) && d > 0))
  ).sort((a, b) => a - b);
  if (unique.length === 0) return 0;

  let best = 1;
  let run = 1;
  for (let i = 1; i < unique.length; i += 1) {
    if (unique[i] === unique[i - 1] + 1) {
      run += 1;
      if (run > best) best = run;
    } else {
      run = 1;
    }
  }
  return best;
}

/**
 * Buduje siatkę dni wyzwania: dla każdego bloczka zwraca stan i flagę
 * „czy klikalny". `today` dostarcza wołający (klient użyje `todayIso()`,
 * testy podadzą stałą).
 */
export function buildCalendar(
  days: number,
  startsAt: string,
  today: string,
  doneDays: number[]
): CalendarCell[] {
  const done = new Set(doneDays);
  const safeDays = Number.isInteger(days) && days > 0 ? days : 0;
  const cells: CalendarCell[] = [];

  for (let day = 1; day <= safeDays; day += 1) {
    const date = addDays(startsAt, day - 1);
    const reachable = isDayReachable(day, safeDays, startsAt, today);
    const isToday = date === today;

    let state: CalendarCellState;
    if (!reachable) {
      state = 'future';
    } else if (isToday) {
      state = done.has(day) ? 'today-done' : 'today-open';
    } else if (done.has(day)) {
      state = 'past-done';
    } else {
      state = 'past-open';
    }

    cells.push({
      day,
      date,
      state,
      canToggle: reachable,
      isToday,
    });
  }

  return cells;
}

/**
 * Dzisiejsza data w lokalnej strefie użytkownika jako 'YYYY-MM-DD'.
 * Celowo lokalna, nie UTC — `challenge.day` użytkownik odhacza w kontekście
 * „u mnie jest dziś", a nie „w Greenwich".
 */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
