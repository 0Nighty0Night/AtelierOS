-- ATELIER OS — 0021 drawing profile
-- Profil rysunku użytkownika: czym rysuje, co rysuje, w jakim stylu, jakie ma
-- doświadczenie i nad czym chce pracować.
--
-- Kontekst: prompt mentora miał zaszyty profil „rysunek cyfrowy / anime alt
-- style”. To była preferencja autora aplikacji, nie użytkownika. Profil
-- przenosimy do bazy i to on — a nie zaszyta lista — jest jedynym źródłem
-- prawdy o tym, kto rysuje i jak.
--
-- Wszystkie kolumny dodawane przez `if not exists`. Safe to re-run.
-- Run the whole file in Supabase → SQL Editor → Run.
-- Requires 0001_init.sql (profiles). Kolumny z 0010 są niezależne.
--
-- drawing_profile_completed_at:
--   null      → onboarding mentora jeszcze nie odbyty
--   not null  → użytkownik wybrał profil (może go zmienić w Ustawieniach)

-- =========================================================================
-- 1) KOLUMNY SKALARNE
-- =========================================================================
alter table public.profiles add column if not exists drawing_style text;
alter table public.profiles add column if not exists drawing_style_notes text;
alter table public.profiles add column if not exists drawing_experience text;
alter table public.profiles
  add column if not exists drawing_profile_completed_at timestamptz;

-- =========================================================================
-- 2) KOLUMNY TABLICOWE
-- =========================================================================
-- Ten sam wzorzec co w 0010_profile_artistic.sql: najpierw nullable, potem
-- backfill, na końcu default + NOT NULL. Pojedyncze
-- `add column ... text[] not null default '{}'::text[]` potrafi się wywalić
-- na części konfiguracji Postgres/Supabase (literał tablicowy parsowany
-- inaczej niż skalarne defaulty).
alter table public.profiles add column if not exists drawing_media text[];
alter table public.profiles add column if not exists drawing_subjects text[];
alter table public.profiles add column if not exists drawing_goals text[];

update public.profiles set drawing_media = array[]::text[] where drawing_media is null;
update public.profiles set drawing_subjects = array[]::text[] where drawing_subjects is null;
update public.profiles set drawing_goals = array[]::text[] where drawing_goals is null;

alter table public.profiles alter column drawing_media set default array[]::text[];
alter table public.profiles alter column drawing_media set not null;
alter table public.profiles alter column drawing_subjects set default array[]::text[];
alter table public.profiles alter column drawing_subjects set not null;
alter table public.profiles alter column drawing_goals set default array[]::text[];
alter table public.profiles alter column drawing_goals set not null;

-- =========================================================================
-- 3) OGRANICZENIA
-- =========================================================================
-- Wartości zgodne z listami w src/lib/drawing-profile.ts.
alter table public.profiles drop constraint if exists profiles_drawing_experience_chk;
alter table public.profiles add constraint profiles_drawing_experience_chk
  check (
    drawing_experience is null
    or drawing_experience in ('beginner','intermediate','advanced','professional')
  );

alter table public.profiles drop constraint if exists profiles_drawing_style_notes_chk;
alter table public.profiles add constraint profiles_drawing_style_notes_chk
  check (drawing_style_notes is null or char_length(drawing_style_notes) <= 280);

-- Limity tablic. UI jest ostrzejsze (8 / 8 / 4), baza ma zapas — dzięki temu
-- przyszłe rozszerzenie listy opcji nie wymaga migracji.
alter table public.profiles drop constraint if exists profiles_drawing_media_len_chk;
alter table public.profiles add constraint profiles_drawing_media_len_chk
  check (array_length(drawing_media, 1) is null or array_length(drawing_media, 1) <= 20);

alter table public.profiles drop constraint if exists profiles_drawing_subjects_len_chk;
alter table public.profiles add constraint profiles_drawing_subjects_len_chk
  check (array_length(drawing_subjects, 1) is null or array_length(drawing_subjects, 1) <= 20);

alter table public.profiles drop constraint if exists profiles_drawing_goals_len_chk;
alter table public.profiles add constraint profiles_drawing_goals_len_chk
  check (array_length(drawing_goals, 1) is null or array_length(drawing_goals, 1) <= 12);

-- =========================================================================
-- 4) KOMENTARZE
-- =========================================================================
comment on column public.profiles.drawing_media is
  'Środki / narzędzia: graphite, digital, watercolor, … (lista w src/lib/drawing-profile.ts)';
comment on column public.profiles.drawing_subjects is
  'Tematy: characters, environments, comics, … (lista w src/lib/drawing-profile.ts)';
comment on column public.profiles.drawing_style is
  'Główny styl: anime, manga, semiRealism, … albo NULL gdy nie wybrano';
comment on column public.profiles.drawing_style_notes is
  'Swobodny dopisek o stylu (max 280 znaków)';
comment on column public.profiles.drawing_experience is
  'beginner | intermediate | advanced | professional';
comment on column public.profiles.drawing_goals is
  'Nad czym użytkownik chce pracować: anatomy, color, …';
comment on column public.profiles.drawing_profile_completed_at is
  'NULL = onboarding mentora jeszcze nie odbyty; NOT NULL = profil wybrany';

select pg_notify('pgrst', 'reload schema');
