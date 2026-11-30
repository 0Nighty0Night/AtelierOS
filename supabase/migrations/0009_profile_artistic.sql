-- ATELIER OS — 0009 profile artistic enrichment
-- Adds artistic identity & visual customization columns to public.profiles.
-- All columns are additive (if not exists). Safe to re-run.
--
-- Run the whole file in Supabase → SQL Editor → Run.
-- Requires 0001_init (profiles) and 0004_mentor_reviews (posts) to be applied first.

alter table public.profiles add column if not exists tagline text;
alter table public.profiles add column if not exists location text;
alter table public.profiles add column if not exists website_url text;
alter table public.profiles add column if not exists instagram_handle text;
alter table public.profiles add column if not exists artstation_handle text;

-- Array columns: add as nullable first, backfill existing rows, then set
-- default + NOT NULL in separate steps. A single
-- `add column ... text[] not null default '{}'::text[]` can fail on some
-- Postgres/Supabase configurations because the array literal is parsed
-- differently from scalar defaults (booleans, text, etc.).
alter table public.profiles add column if not exists mediums text[];
alter table public.profiles add column if not exists styles text[];
alter table public.profiles add column if not exists featured_skill_keys text[];

update public.profiles set mediums = array[]::text[] where mediums is null;
update public.profiles set styles = array[]::text[] where styles is null;
update public.profiles
  set featured_skill_keys = array[]::text[]
  where featured_skill_keys is null;

alter table public.profiles alter column mediums set default array[]::text[];
alter table public.profiles alter column mediums set not null;
alter table public.profiles alter column styles set default array[]::text[];
alter table public.profiles alter column styles set not null;
alter table public.profiles
  alter column featured_skill_keys set default array[]::text[];
alter table public.profiles
  alter column featured_skill_keys set not null;

alter table public.profiles add column if not exists influences text;
alter table public.profiles add column if not exists open_for_commissions boolean not null default false;
alter table public.profiles add column if not exists profile_accent text;
alter table public.profiles add column if not exists profile_banner_pattern text not null default 'none';
alter table public.profiles add column if not exists pinned_post_id uuid references public.posts(id) on delete set null;

-- Constrain the banner pattern to the known set (matches BANNER_PATTERNS in code).
alter table public.profiles drop constraint if exists profiles_banner_pattern_chk;
alter table public.profiles add constraint profiles_banner_pattern_chk
  check (profile_banner_pattern in ('none','dots','grid','waves','diagonal','noise'));

select pg_notify('pgrst', 'reload schema');
