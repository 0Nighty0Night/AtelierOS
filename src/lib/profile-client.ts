'use client';

import { createClient } from '@/lib/supabase/client';
import { DEFAULT_SKILLS } from './defaults';
import { parseSkillLines } from './markdown';
import { Skill } from './types';
import { todayYmd, yesterdayYmd } from './streak';

export interface ClientProfile {
  skills: Skill[];
  theme_id: string;
  custom_theme: {
    primary: string;
    accent: string;
    mode: 'light' | 'dark';
  } | null;
  gemini_model: string;
  streak_count: number;
  streak_last_date: string;
  mentor_status: 'online' | 'standby' | 'offline';
  activation_date: string | null;
  display_name: string | null;
  bio: string | null;
  avatar_url: string | null;
  banner_url: string | null;
  created_at: string | null;
  // Artistic identity & profile-page customization (migration 0009).
  tagline: string | null;
  location: string | null;
  website_url: string | null;
  instagram_handle: string | null;
  artstation_handle: string | null;
  mediums: string[];
  styles: string[];
  influences: string | null;
  open_for_commissions: boolean;
  profile_accent: string | null;
  profile_banner_pattern: string;
  pinned_post_id: string | null;
  featured_skill_keys: string[];
}

function describeError(message: string): string {
  if (message.includes('permission denied for table profiles')) {
    return (
      'Brak uprawnień do tabeli profiles. Wykonaj migrację ' +
      'supabase/migrations/0002_profile_visual.pgsql w Supabase SQL Editor ' +
      '(cała zawartość, jedno Run), potem "' +
      "select pg_notify('pgrst', 'reload schema');" +
      '" i odśwież stronę. Surowy błąd: ' +
      message
    );
  }
  if (message.includes('permission denied')) {
    return (
      'Brak uprawnień w bazie. Wykonaj migrację ' +
      'supabase/migrations/0002_profile_visual.pgsql (cała zawartość, jedno Run), ' +
      "potem \"select pg_notify('pgrst', 'reload schema');\" i odśwież stronę. " +
      'Surowy błąd: ' +
      message
    );
  }
  if (message.includes('new row violates row-level security policy')) {
    return (
      'RLS blokuje zapis (polityka w bazie). Sprawdź w Supabase → ' +
      'Authentication → Policies dla tabeli profiles. Surowy błąd: ' +
      message
    );
  }
  if (message.includes('column') && message.includes('does not exist')) {
    return (
      'Brak kolumny w tabeli profiles. Wykonaj migrację ' +
      'supabase/migrations/0009_profile_artistic.pgsql. Surowy błąd: ' +
      message
    );
  }
  if (
    message.includes('Could not find the table') ||
    message.includes('schema cache')
  ) {
    return (
      'Brak tabeli public.profiles. Wykonaj migrację ' +
      'supabase/migrations/0001_init.pgsql. Surowy błąd: ' +
      message
    );
  }
  return message;
}

/**
 * Gwarantuje, że zapytanie do profiles odbędzie się z aktywną sesją.
 * - `getUser()` uderza w Supabase Auth (nie tylko localStorage), więc daje
 *   pewność, że JWT jest aktualny i wstrzyknięty do kolejnych żądań.
 * - Jeśli sesji brak — zwracamy null bez wykonywania zapytania (unikamy
 *   wyścigu, w którym rola to `anon`).
 */
async function ensureAuthUser() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

const PROFILE_SELECT =
  'skills, theme_id, custom_theme, gemini_model, streak_count, ' +
  'streak_last_date, mentor_status, activation_date, display_name, bio, ' +
  'avatar_url, banner_url, created_at, tagline, location, website_url, ' +
  'instagram_handle, artstation_handle, mediums, styles, influences, ' +
  'open_for_commissions, profile_accent, profile_banner_pattern, ' +
  'pinned_post_id, featured_skill_keys';

export async function loadProfile(): Promise<ClientProfile | null> {
  const { supabase, user } = await ensureAuthUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_SELECT)
    .eq('id', user.id)
    .maybeSingle();

  if (error) {
    console.error('[profile] loadProfile error:', describeError(error.message));
    return null;
  }
  if (!data) return null;

  const skills =
    Array.isArray(data.skills) && data.skills.length
      ? (data.skills as Skill[])
      : DEFAULT_SKILLS;

  const mediums = Array.isArray(data.mediums)
    ? (data.mediums as string[])
    : [];
  const styles = Array.isArray(data.styles) ? (data.styles as string[]) : [];
  const featured = Array.isArray(data.featured_skill_keys)
    ? (data.featured_skill_keys as string[])
    : [];

  return {
    skills,
    theme_id: data.theme_id ?? 'atelier',
    custom_theme:
      (data.custom_theme as ClientProfile['custom_theme']) ?? null,
    gemini_model: data.gemini_model ?? 'gemini-2.5-flash',
    streak_count: data.streak_count ?? 0,
    streak_last_date: data.streak_last_date ?? '',
    mentor_status:
      (data.mentor_status as ClientProfile['mentor_status']) ?? 'offline',
    activation_date: data.activation_date ?? null,
    display_name: data.display_name ?? null,
    bio: data.bio ?? null,
    avatar_url: data.avatar_url ?? null,
    banner_url: data.banner_url ?? null,
    created_at: data.created_at ?? null,
    tagline: data.tagline ?? null,
    location: data.location ?? null,
    website_url: data.website_url ?? null,
    instagram_handle: data.instagram_handle ?? null,
    artstation_handle: data.artstation_handle ?? null,
    mediums,
    styles,
    influences: data.influences ?? null,
    open_for_commissions: !!data.open_for_commissions,
    profile_accent: data.profile_accent ?? null,
    profile_banner_pattern: data.profile_banner_pattern ?? 'none',
    pinned_post_id: data.pinned_post_id ?? null,
    featured_skill_keys: featured,
  };
}

export interface ProfileFieldsPatch {
  display_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  banner_url?: string | null;
  // Artistic enrichment (migration 0009).
  tagline?: string | null;
  location?: string | null;
  website_url?: string | null;
  instagram_handle?: string | null;
  artstation_handle?: string | null;
  mediums?: string[];
  styles?: string[];
  influences?: string | null;
  open_for_commissions?: boolean;
  profile_accent?: string | null;
  profile_banner_pattern?: string;
  pinned_post_id?: string | null;
  featured_skill_keys?: string[];
}

export async function updateProfileFieldsInDb(
  patch: ProfileFieldsPatch
): Promise<void> {
  const { supabase, user } = await ensureAuthUser();
  if (!user) throw new Error('Nie jesteś zalogowany.');

  // .select('id') ogranicza RETURNING do samego id — mniej danych, bezpieczniej.
  const { error } = await supabase
    .from('profiles')
    .upsert({ id: user.id, ...patch }, { onConflict: 'id' })
    .select('id');

  if (error) {
    throw new Error(describeError(error.message));
  }
}

export async function loadSkillsFromDb(): Promise<Skill[]> {
  const profile = await loadProfile();
  return profile?.skills ?? DEFAULT_SKILLS;
}

export async function updateSkillsInDb(skills: Skill[]): Promise<void> {
  const { supabase, user } = await ensureAuthUser();
  if (!user) return;
  await supabase
    .from('profiles')
    .upsert({ id: user.id, skills }, { onConflict: 'id' })
    .select('id');
}

function normalizeLabel(label: string): string {
  return label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export async function applySkillUpdateToDb(raw: string): Promise<Skill[]> {
  const parsed = parseSkillLines(raw);
  if (!parsed.length) return [];

  const current = await loadSkillsFromDb();
  const byLabel = new Map(
    parsed.map((p) => [normalizeLabel(p.label), p.value])
  );

  const next = current.map((s) => {
    const v = byLabel.get(normalizeLabel(s.label));
    return v === undefined ? s : { ...s, value: v };
  });

  await updateSkillsInDb(next);
  return next;
}

export async function bumpStreakInDb(): Promise<{
  count: number;
  lastDate: string;
} | null> {
  const { supabase, user } = await ensureAuthUser();
  if (!user) return null;

  const { data } = await supabase
    .from('profiles')
    .select('streak_count, streak_last_date')
    .eq('id', user.id)
    .maybeSingle();

  const today = todayYmd();
  const yesterday = yesterdayYmd();

  if (!data) {
    await supabase
      .from('profiles')
      .upsert(
        { id: user.id, streak_count: 1, streak_last_date: today },
        { onConflict: 'id' }
      )
      .select('id');
    return { count: 1, lastDate: today };
  }

  if (data.streak_last_date === today) {
    return { count: data.streak_count, lastDate: data.streak_last_date };
  }

  const nextCount =
    data.streak_last_date === yesterday ? data.streak_count + 1 : 1;

  await supabase
    .from('profiles')
    .upsert(
      { id: user.id, streak_count: nextCount, streak_last_date: today },
      { onConflict: 'id' }
    )
    .select('id');

  return { count: nextCount, lastDate: today };
}
