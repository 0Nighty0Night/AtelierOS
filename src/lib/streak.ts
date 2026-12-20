export const STREAK_STORAGE_KEY = 'atelier-os:streak';

export interface StreakState {
  count: number;
  lastDate: string;
}

export type StreakStatus = 'empty' | 'active' | 'risk' | 'broken';

export function dateToYmd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function todayYmd(): string {
  return dateToYmd(new Date());
}

export function yesterdayYmd(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dateToYmd(d);
}

/** Łagodna seria: jeden opuszczony dzień nie zrywa serii (tylko dwa i więcej). */
export const STREAK_GRACE_DAYS = 1;

export function daysAgoYmd(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() - n);
  return dateToYmd(d);
}

/** Czy seria trwa, jeśli ostatni dzień to `lastDate` (wczoraj lub w okresie łaski). */
export function isStreakContinued(lastDate: string): boolean {
  for (let n = 1; n <= 1 + STREAK_GRACE_DAYS; n++) {
    if (lastDate === daysAgoYmd(n)) return true;
  }
  return false;
}

export function loadStreak(): StreakState {
  if (typeof window === 'undefined') return { count: 0, lastDate: '' };
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.count === 'number' &&
        typeof parsed.lastDate === 'string'
      ) {
        return { count: parsed.count, lastDate: parsed.lastDate };
      }
    }
  } catch {}
  return { count: 0, lastDate: '' };
}

export function saveStreak(state: StreakState): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(state));
}

export function bumpStreak(): StreakState {
  const current = loadStreak();
  const today = todayYmd();

  if (current.lastDate === today) return current;

  const next: StreakState = isStreakContinued(current.lastDate)
    ? { count: current.count + 1, lastDate: today }
    : { count: 1, lastDate: today };

  saveStreak(next);
  return next;
}

export function getStreakStatus(state: StreakState): StreakStatus {
  if (state.count === 0) return 'empty';
  const today = todayYmd();
  if (state.lastDate === today) return 'active';
  if (isStreakContinued(state.lastDate)) return 'risk';
  return 'broken';
}

/** Seria z dni aktywności (YYYY-MM-DD): kolejne dni kończące się na ostatnim. */
export function streakFromDays(days: string[]): StreakState {
  const set = new Set(days);
  const lastDate = [...set].sort().pop();
  if (!lastDate) return { count: 0, lastDate: '' };
  let count = 0;
  const d = new Date(`${lastDate}T12:00:00`);
  while (set.has(dateToYmd(d))) {
    count++;
    d.setDate(d.getDate() - 1);
  }
  return { count, lastDate };
}
