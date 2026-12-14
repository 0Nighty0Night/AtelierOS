/**
 * Dziennik praktyki (#5 z BACKLOG.md) — czysta logika.
 *
 * Cały moduł jest niezależny od Supabase i od Reacta, żeby dał się pokryć
 * testem `vitest` bez mocków. Reguły walidacji muszą być dokładnie te same
 * w formularzu (klient) i w schemacie bazy (`minutes` CHECK), inaczej
 * użytkownik dostanie błąd dopiero po "Zapisz".
 */

import type { SkillKey } from './types';
import type { TranslationKey } from './i18n/dictionaries/en';

/** Limit długości notatki — spójny z `profile.caption` (tam też 500). */
export const NOTE_MAX = 500;

/** Górny limit minut w jednej sesji (24 h) — kontrakt z CHECK w migracji. */
export const MINUTES_MAX = 1440;

/** Kształt wiersza w `public.practice_sessions`. */
export interface PracticeSession {
  id: string;
  date: string; // 'YYYY-MM-DD' (bez strefy — kolumna `date`)
  minutes: number;
  skill_ids: SkillKey[];
  note: string | null;
  mood: number | null; // 1–5, opcjonalny
  image_data?: string | null;
  created_at: string;
}

/**
 * Stan formularza „nowy wpis" (draft). `note` jest tu zawsze stringiem (może
 * być pusty), a dopiero przy zapisie konwertujemy `''` → `null`. Dzięki temu
 * input ma jedną reprezentację, a DB nie zapisuje pustych stringów.
 */
export interface PracticeDraft {
  date: string;
  minutes: number;
  skill_ids: SkillKey[];
  note: string;
  mood: number | null;
}

/** Wejście do insertu — to, co faktycznie leci do bazy. */
export interface PracticeInsert {
  date: string;
  minutes: number;
  skill_ids: SkillKey[];
  note: string | null;
  mood: number | null;
  image_data?: string | null;
}

export type PracticeErrorCode = 'date' | 'minutes' | 'skills' | 'note' | 'mood';

export interface PracticeError {
  code: PracticeErrorCode;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Walidacja formatu i realności daty (bez strefy — tylko Y-M-D). */
export function isValidDate(s: string): boolean {
  if (!DATE_RE.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  if (m < 1 || m > 12) return false;
  if (d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Data w formacie `YYYY-MM-DD` dla LOKALNEGO „dziś" — używana jako domyślna
 * wartość pola `date` i jako `max` w `<input type="date">`. Celowo nie UTC
 * (użytkownik w Warszawie o 23:30 ma jeszcze „dziś", nie jutro).
 */
export function todayIso(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Czy data nie jest z przyszłości względem LOKALNEJ daty `now`. */
export function isNotFuture(s: string, now: Date = new Date()): boolean {
  if (!isValidDate(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const cmp = new Date(y, m - 1, d).getTime();
  const today = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate()
  ).getTime();
  return cmp <= today;
}

/**
 * Reguły walidacji wpisu. Zwraca `null` dla poprawnych danych albo
 * pierwszy napotkany błąd (`{ code }`) — kolejność ma znaczenie, żeby
 * formularz pokazywał JEDEN komunikat naraz, tak jak przy onboardingu
 * profilu rysunku.
 */
export function validatePracticeDraft(
  draft: PracticeDraft,
  now: Date = new Date()
): PracticeError | null {
  if (!isNotFuture(draft.date, now)) return { code: 'date' };
  if (
    !Number.isInteger(draft.minutes) ||
    draft.minutes < 1 ||
    draft.minutes > MINUTES_MAX
  ) {
    return { code: 'minutes' };
  }
  if (draft.skill_ids.length === 0) return { code: 'skills' };
  if (draft.note.length > NOTE_MAX) return { code: 'note' };
  if (
    draft.mood !== null &&
    (!Number.isInteger(draft.mood) || draft.mood < 1 || draft.mood > 5)
  ) {
    return { code: 'mood' };
  }
  return null;
}

/** Klucz miesiąca (`YYYY-MM`) wyciągnięty z kolumny `date`. */
export function monthKey(isoDate: string): string {
  return isoDate.slice(0, 7);
}

/**
 * Suma minut w danym miesiącu (klucz `YYYY-MM`). Używane w pasku
 * podsumowania („minut w tym miesiącu") i w nagłówku miesiąca.
 */
export function minutesInMonth(
  sessions: ReadonlyArray<Pick<PracticeSession, 'date' | 'minutes'>>,
  ym: string
): number {
  let sum = 0;
  for (const s of sessions) {
    if (monthKey(s.date) === ym) sum += s.minutes;
  }
  return sum;
}

/**
 * Grupowanie po miesiącu. Miesiące sortowane malejąco (nowe na górze),
 * wpisy w miesiącu — po dacie malejąco. `Map` zachowuje kolejność
 * wstawiania, więc UI może iść po `keys()` bez dodatkowego sortowania.
 *
 * `T` pozwala grupować dowolny „podtyp" sesji bez rzutowania w miejscu
 * wywołania (użyte w page.tsx i w teście).
 */
export function groupByMonth<T extends Pick<PracticeSession, 'date'>>(
  sessions: ReadonlyArray<T>
): Map<string, T[]> {
  const buckets = new Map<string, T[]>();
  for (const s of sessions) {
    const key = monthKey(s.date);
    const arr = buckets.get(key);
    if (arr) arr.push(s);
    else buckets.set(key, [s]);
  }

  const sorted = new Map<string, T[]>();
  for (const key of [...buckets.keys()].sort().reverse()) {
    const arr = buckets.get(key)!.slice();
    arr.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
    sorted.set(key, arr);
  }
  return sorted;
}

/**
 * Klucz liczby wpisów z poprawną polską odmianą (1 wpis / 2 wpisy /
 * 5 wpisów). Po angielsku `sessionsCountFew` i `sessionsCountMany` mają tę
 * samą treść, więc dla EN wynik jest poprawny niezależnie od formy.
 */
export function sessionsCountKey(n: number): TranslationKey {
  if (n === 1) return 'practice.sessionsCountOne';
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return 'practice.sessionsCountFew';
  }
  return 'practice.sessionsCountMany';
}
