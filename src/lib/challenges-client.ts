'use client';

import { createClient } from '@/lib/supabase/client';
import type { ChallengeSummary } from './challenges';

/**
 * Warstwa danych dla wyzwań 30-dniowych (backlog #9).
 *
 * Wszystkie zapytania idą przez fabrykę `createClient()` — tak samo jak
 * w `profile-client.ts`. `user_id` do polityk RLS zawsze bierzemy z sesji
 * (`auth.getUser()`), nigdy z argumentu funkcji, żeby UI nie mogło
 * „podszyć się" za innym kontem.
 *
 * Błędy mapujemy przez `describeError`, żeby najczęstsze przypadki
 * (brak migracji 0022, RLS blokuje insert/delete) dawały konkretną
 * instrukcję, a nie surowy postgres-owy komunikat.
 */

interface ChallengeRow {
  id: string;
  slug: string;
  days: number;
  starts_at: string;
  active: boolean;
}

interface ProgressRow {
  challenge_id: string;
  day: number;
}

function describeError(message: string): string {
  if (
    /relation\s+"?public\.challenges"?\s+does not exist/i.test(message) ||
    /Could not find the table\s+'?public\.challenges'?/i.test(message)
  ) {
    return (
      'Brak tabeli challenges. Wykonaj migrację ' +
      'supabase/migrations/0022_challenges.sql w Supabase → SQL Editor, ' +
      "potem select pg_notify('pgrst', 'reload schema'); i odśwież stronę. " +
      'Surowy błąd: ' +
      message
    );
  }
  if (
    /relation\s+"?public\.challenge_progress"?\s+does not exist/i.test(
      message
    ) ||
    /Could not find the table\s+'?public\.challenge_progress'?/i.test(message)
  ) {
    return (
      'Brak tabeli challenge_progress. Wykonaj migrację ' +
      'supabase/migrations/0022_challenges.sql w Supabase → SQL Editor, ' +
      "potem select pg_notify('pgrst', 'reload schema'); i odśwież stronę. " +
      'Surowy błąd: ' +
      message
    );
  }
  if (/new row violates row-level security/i.test(message)) {
    return (
      'RLS blokuje zapis. Sprawdź polityki insert/delete na tabeli ' +
      'challenge_progress. Surowy błąd: ' +
      message
    );
  }
  return message;
}

async function ensureAuthUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

function toSummary(row: ChallengeRow, doneDays: number[]): ChallengeSummary {
  return {
    id: row.id,
    slug: row.slug,
    days: row.days,
    startsAt: row.starts_at,
    active: row.active,
    doneDays,
  };
}

/**
 * Lista aktywnych wyzwań + odhaczone dni bieżącego użytkownika.
 *
 * Dwa zapytania zamiast join-a — zależność progress → challenges przez
 * `in(...)` jest prostsza i pozwala ominąć brak FK w starszej bazie.
 */
export async function listChallenges(): Promise<ChallengeSummary[]> {
  const { supabase, user } = await ensureAuthUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from('challenges')
    .select('id, slug, days, starts_at, active')
    .eq('active', true)
    .order('starts_at', { ascending: false });

  if (error) throw new Error(describeError(error.message));

  const rows = (data as ChallengeRow[] | null) ?? [];
  if (rows.length === 0) return [];

  const ids = rows.map((r) => r.id);
  const { data: progress, error: progressError } = await supabase
    .from('challenge_progress')
    .select('challenge_id, day')
    .eq('user_id', user.id)
    .in('challenge_id', ids);

  if (progressError) throw new Error(describeError(progressError.message));

  const byChallenge = new Map<string, number[]>();
  for (const p of (progress as ProgressRow[] | null) ?? []) {
    const arr = byChallenge.get(p.challenge_id);
    if (arr) arr.push(p.day);
    else byChallenge.set(p.challenge_id, [p.day]);
  }

  return rows.map((r) => toSummary(r, byChallenge.get(r.id) ?? []));
}

/**
 * Pojedyncze wyzwanie po ID. `null` = brak rekordu (np. wyzwanie usunięte);
 * błędy bazy rzucamy wyjątkiem — UI je złapie i pokaże `challenge.loadError`.
 */
export async function loadChallenge(
  id: string
): Promise<ChallengeSummary | null> {
  const { supabase, user } = await ensureAuthUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('challenges')
    .select('id, slug, days, starts_at, active')
    .eq('id', id)
    .maybeSingle();

  if (error) throw new Error(describeError(error.message));
  if (!data) return null;

  const { data: progress, error: progressError } = await supabase
    .from('challenge_progress')
    .select('day')
    .eq('challenge_id', id)
    .eq('user_id', user.id);

  if (progressError) throw new Error(describeError(progressError.message));

  const doneDays = ((progress as { day: number }[] | null) ?? []).map(
    (p) => p.day
  );

  return toSummary(data as ChallengeRow, doneDays);
}

/**
 * Toggle jednego dnia. Insert tolerujemy, gdy trafi na `duplicate key` —
 * UI robi optymistyczne dodanie, więc powtórzony klik nie może wywalić
 * całej akcji. Delete jest idempotentny z natury.
 */
export async function toggleChallengeDay(
  challengeId: string,
  day: number,
  done: boolean
): Promise<void> {
  const { supabase, user } = await ensureAuthUser();
  if (!user) throw new Error('Nie jesteś zalogowany.');

  if (done) {
    const { error } = await supabase
      .from('challenge_progress')
      .insert({ challenge_id: challengeId, user_id: user.id, day });
    if (error && !/duplicate key/i.test(error.message)) {
      throw new Error(describeError(error.message));
    }
    return;
  }

  const { error } = await supabase
    .from('challenge_progress')
    .delete()
    .eq('challenge_id', challengeId)
    .eq('user_id', user.id)
    .eq('day', day);
  if (error) throw new Error(describeError(error.message));
}
