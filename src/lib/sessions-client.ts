'use client';

import { createClient } from '@/lib/supabase/client';

/**
 * Log sesji rysowania z timera „Pracowni".
 *
 * Wywoływane przez `StudioRail` po zakończeniu (00:00) albo przy resecie
 * z aktywną sesją. Zapisujemy tylko sesje >= 60 s — testowe kliknięcia
 * „start/reset" nie powinny zaśmiecać historii.
 *
 * RLS na `drawing_sessions` wymaga, żeby `user_id` = `auth.uid()`. Dlatego
 * jawnie pobieramy `user` z `auth.getUser()` — insert bez `user_id` nie
 * przeszedłby przez politykę `with check`.
 *
 * Zwraca `true` przy powodzeniu; `false` przy braku użytkownika, zbyt
 * krótkiej sesji albo błędzie bazy. Błąd NIE jest rzucany — timer w UI
 * nie powinien się zatrzymywać z powodu problemu z siecią.
 */
export async function logDrawingSession(
  durationSeconds: number
): Promise<boolean> {
  if (!Number.isFinite(durationSeconds) || durationSeconds < 60) {
    return false;
  }

  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return false;

  const now = Date.now();
  const startedAt = new Date(now - durationSeconds * 1000).toISOString();
  const completedAt = new Date(now).toISOString();

  const { error } = await supabase.from('drawing_sessions').insert({
    user_id: user.id,
    started_at: startedAt,
    completed_at: completedAt,
    duration_seconds: Math.round(durationSeconds),
  });

  return !error;
}

export interface DrawingSessionRow {
  id: string;
  started_at: string;
  completed_at: string | null;
  duration_seconds: number;
}

/**
 * Ostatnie N sesji — hook pod przyszłe statystyki (minuty w tygodniu,
 * wykres regularności). Na razie nieużywane w UI, ale trzymamy obok
 * `logDrawingSession`, żeby cały kontrakt tej tabeli żył w jednym pliku.
 */
export async function loadRecentSessions(
  limit = 20
): Promise<DrawingSessionRow[]> {
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('drawing_sessions')
    .select('id, started_at, completed_at, duration_seconds')
    .order('started_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];
  return data as DrawingSessionRow[];
}
