'use client';

/**
 * Warstwa Supabase dla dziennika praktyki (#5).
 *
 * Cała walidacja i typy żyją w `./practice.ts` (czysta logika, pokryta
 * `vitest`). Ten plik jest wyłącznie cienkim adapterem — nie zawiera
 * reguł biznesowych.
 *
 * `mapPracticeRow` odfiltrowuje `skill_ids` z bazy do znanego zbioru
 * `DEFAULT_SKILLS`. Powód: `skill_ids` to `text[]`, więc DB nie wymusza
 * poprawności klucza. Jeśli w przyszłości zmienimy listę umiejętności,
 * stare wiersze z nieistniejącym kluczem nie mogą wywalić renderu — po
 * prostu wypadają przy mapowaniu.
 */

import { enqueue } from '@/lib/offline-queue';
import { createClient } from '@/lib/supabase/client';
import { DEFAULT_SKILLS } from './defaults';
import type { PracticeInsert, PracticeSession } from './practice';
import type { SkillKey } from './types';

/** Zbiór znanych kluczy — wyprowadzony z listy domyślnych umiejętności. */
const VALID_SKILL_KEYS: ReadonlySet<string> = new Set<string>(
  DEFAULT_SKILLS.map((s) => s.key)
);

/** Normalizuje `skill_ids` z bazy: odrzuca nieznane i duplikaty. */
function sanitizeSkillIds(raw: unknown): SkillKey[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SkillKey[] = [];
  for (const item of raw) {
    if (typeof item !== 'string') continue;
    if (!VALID_SKILL_KEYS.has(item) || seen.has(item)) continue;
    seen.add(item);
    out.push(item as SkillKey);
  }
  return out;
}

/** Surowy kształt wiersza wracający z Supabase (`practice_sessions`). */
interface PracticeRow {
  id: string;
  date: string;
  minutes: number;
  skill_ids: string[] | null;
  note: string | null;
  mood: number | null;
  image_data: string | null;
  created_at: string;
}

/** Mapper wiersz → model domenowy. Eksportowany dla testów wyrywkowych. */
export function mapPracticeRow(row: PracticeRow): PracticeSession {
  return {
    id: row.id,
    date: row.date,
    minutes: row.minutes,
    skill_ids: sanitizeSkillIds(row.skill_ids),
    note: row.note,
    mood: row.mood,
    image_data: row.image_data,
    created_at: row.created_at,
  };
}

/**
 * Wczytuje wszystkie sesje bieżącego użytkownika. Sortowanie robi baza
 * (po `date desc` a potem `created_at desc`), więc to samo zapytanie
 * zasila zarówno widok „lista", jak i ewentualne przyszłe „streak".
 */
export async function loadPracticeSessions(): Promise<PracticeSession[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('practice_sessions')
    .select('id, date, minutes, skill_ids, note, mood, image_data, created_at')
    .order('date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw error;
  return ((data ?? []) as PracticeRow[]).map(mapPracticeRow);
}

/**
 * Wstawia nową sesję i zwraca jej zmapowany wiersz (z `id` i
 * `created_at` z DB). `user_id` uzupełniamy po stronie klienta, bo
 * `PracticeInsert` celowo go nie zawiera — model domenowy nie miesza
 * tożsamości z treścią.
 */
export async function insertPracticeSession(
  insert: PracticeInsert
): Promise<PracticeSession> {
  // Offline (#40): wpis czeka w kolejce i poleci po powrocie sieci.
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    enqueue(localStorage, {
      date: insert.date,
      minutes: insert.minutes,
      skill_ids: insert.skill_ids,
      note: insert.note,
      mood: insert.mood,
      image_data: insert.image_data ?? null,
    });
    return mapPracticeRow({
      id: `pending-${Date.now()}`,
      date: insert.date,
      minutes: insert.minutes,
      skill_ids: insert.skill_ids,
      note: insert.note,
      mood: insert.mood,
      image_data: insert.image_data ?? null,
      created_at: new Date().toISOString(),
    });
  }

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('practice_sessions')
    .insert({
      user_id: user.id,
      date: insert.date,
      minutes: insert.minutes,
      skill_ids: insert.skill_ids,
      note: insert.note,
      mood: insert.mood,
      image_data: insert.image_data ?? null,
    })
    .select('id, date, minutes, skill_ids, note, mood, image_data, created_at')
    .single();

  if (error) throw error;
  return mapPracticeRow(data as PracticeRow);
}

/** Usuwa sesję (RLS i tak ogranicza do właściciela). */
export async function deletePracticeSession(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('practice_sessions')
    .delete()
    .eq('id', id);
  if (error) throw error;
}
