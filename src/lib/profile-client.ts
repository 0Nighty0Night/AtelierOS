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
  /** Flagi moderacji (migracja 0014) — opcjonalne w typie, ale zawsze
   * ustawiane przez `loadProfile` (na starej bazie `false`). */
  is_admin?: boolean;
  is_banned?: boolean;
}

function isMissingColumnError(message: string): boolean {
  return (
    /Could not find the '?[\w]+'? column/i.test(message) ||
    /column .* does not exist/i.test(message) ||
    /column `?[\w]+`? of relation/i.test(message) ||
    (message.includes('column') && message.includes('schema cache'))
  );
}

function isMissingTableError(message: string): boolean {
  return (
    /Could not find the table/i.test(message) ||
    /relation "?public\.profiles"? does not exist/i.test(message) ||
    /Could not find the relation/i.test(message)
  );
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
  if (isMissingColumnError(message)) {
    return (
      'Brak kolumny w tabeli profiles. Wykonaj kolejno: ' +
      '1) Supabase → SQL Editor → wklej całą zawartość ' +
      '   supabase/migrations/0010_profile_artistic.sql → Run; ' +
      "2) w tym samym edytorze: select pg_notify('pgrst', 'reload schema'); " +
      '3) odśwież stronę i ponów zapis. Surowy błąd: ' +
      message
    );
  }
  if (isMissingTableError(message)) {
    return (
      'Brak tabeli public.profiles. Wykonaj migrację ' +
      'supabase/migrations/0001_init.pgsql (cała zawartość, jedno Run), ' +
      "potem \"select pg_notify('pgrst', 'reload schema');\" i odśwież stronę. " +
      'Surowy błąd: ' +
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

const PROFILE_SELECT_BASE =
  'skills, theme_id, custom_theme, gemini_model, streak_count, ' +
  'streak_last_date, mentor_status, activation_date, display_name, bio, ' +
  'avatar_url, banner_url, created_at, tagline, location, website_url, ' +
  'instagram_handle, artstation_handle, mediums, styles, influences, ' +
  'open_for_commissions, profile_accent, profile_banner_pattern, ' +
  'pinned_post_id, featured_skill_keys';

// Rozszerzenie o kolumny admina (0014).
const PROFILE_SELECT_ADMIN = PROFILE_SELECT_BASE + ', is_admin, is_banned';

// Fallback sprzed 0010.
const PROFILE_SELECT_LEGACY =
  'skills, theme_id, custom_theme, gemini_model, streak_count, ' +
  'streak_last_date, mentor_status, activation_date, display_name, bio, ' +
  'avatar_url, banner_url, created_at';

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? (value as string[]) : [];
}

export async function loadProfile(): Promise<ClientProfile | null> {
  const { supabase, user } = await ensureAuthUser();
  if (!user) return null;

  let data: Record<string, unknown> | null = null;
  let error: { message: string } | null = null;

  // Krok 1: full (artystyczne + admin).
  {
    const res = await supabase
      .from('profiles')
      .select(PROFILE_SELECT_ADMIN)
      .eq('id', user.id)
      .maybeSingle();
    data = (res.data as Record<string, unknown> | null) ?? null;
    error = res.error ?? null;
  }

  // Krok 2: brak kolumn admina (0014) — schodzimy do SELECT artystycznego.
  if (error && isMissingColumnError(error.message)) {
    console.warn(
      '[profile] loadProfile: brak kolumn admina (0014), używam SELECT artystycznego.'
    );
    const res = await supabase
      .from('profiles')
      .select(PROFILE_SELECT_BASE)
      .eq('id', user.id)
      .maybeSingle();
    data = (res.data as Record<string, unknown> | null) ?? null;
    error = res.error ?? null;
  }

  // Krok 3: brak kolumn artystycznych (0010) — schodzimy do LEGACY.
  if (error && isMissingColumnError(error.message)) {
    console.warn(
      '[profile] loadProfile: brak kolumn artystycznych (0010), używam SELECT legacy.'
    );
    const res = await supabase
      .from('profiles')
      .select(PROFILE_SELECT_LEGACY)
      .eq('id', user.id)
      .maybeSingle();
    data = (res.data as Record<string, unknown> | null) ?? null;
    error = res.error ?? null;
  }

  if (error) {
    console.error('[profile] loadProfile error:', describeError(error.message));
    return null;
  }
  if (!data) return null;

  const skills =
    Array.isArray(data.skills) && (data.skills as Skill[]).length
      ? (data.skills as Skill[])
      : DEFAULT_SKILLS;

  const mentorStatus =
    (data.mentor_status as ClientProfile['mentor_status'] | undefined) ??
    'offline';

  return {
    skills,
    theme_id: (data.theme_id as string | undefined) ?? 'atelier',
    custom_theme:
      (data.custom_theme as ClientProfile['custom_theme'] | undefined) ?? null,
    gemini_model:
      (data.gemini_model as string | undefined) ?? 'gemini-2.5-flash',
    streak_count: (data.streak_count as number | undefined) ?? 0,
    streak_last_date: (data.streak_last_date as string | undefined) ?? '',
    mentor_status: mentorStatus,
    activation_date: (data.activation_date as string | null | undefined) ?? null,
    display_name: (data.display_name as string | null | undefined) ?? null,
    bio: (data.bio as string | null | undefined) ?? null,
    avatar_url: (data.avatar_url as string | null | undefined) ?? null,
    banner_url: (data.banner_url as string | null | undefined) ?? null,
    created_at: (data.created_at as string | null | undefined) ?? null,
    tagline: (data.tagline as string | null | undefined) ?? null,
    location: (data.location as string | null | undefined) ?? null,
    website_url: (data.website_url as string | null | undefined) ?? null,
    instagram_handle:
      (data.instagram_handle as string | null | undefined) ?? null,
    artstation_handle:
      (data.artstation_handle as string | null | undefined) ?? null,
    mediums: toStringArray(data.mediums),
    styles: toStringArray(data.styles),
    influences: (data.influences as string | null | undefined) ?? null,
    open_for_commissions: !!data.open_for_commissions,
    profile_accent:
      (data.profile_accent as string | null | undefined) ?? null,
    profile_banner_pattern:
      (data.profile_banner_pattern as string | undefined) ?? 'none',
    pinned_post_id:
      (data.pinned_post_id as string | null | undefined) ?? null,
    featured_skill_keys: toStringArray(data.featured_skill_keys),
    is_admin: data.is_admin === true,
    is_banned: data.is_banned === true,
  };
}

export interface ProfileFieldsPatch {
  display_name?: string | null;
  bio?: string | null;
  avatar_url?: string | null;
  banner_url?: string | null;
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
