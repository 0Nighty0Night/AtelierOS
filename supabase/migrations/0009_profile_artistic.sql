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
alter table public.profiles add column if not exists mediums text[] not null default '{}'::text[];
alter table public.profiles add column if not exists styles text[] not null default '{}'::text[];
alter table public.profiles add column if not exists influences text;
alter table public.profiles add column if not exists open_for_commissions boolean not null default false;
alter table public.profiles add column if not exists profile_accent text;
alter table public.profiles add column if not exists profile_banner_pattern text not null default 'none';
alter table public.profiles add column if not exists pinned_post_id uuid references public.posts(id) on delete set null;
alter table public.profiles add column if not exists featured_skill_keys text[] not null default '{}'::text[];

-- Constrain the banner pattern to the known set (matches BANNER_PATTERNS in code).
alter table public.profiles drop constraint if exists profiles_banner_pattern_chk;
alter table public.profiles add constraint profiles_banner_pattern_chk
  check (profile_banner_pattern in ('none','dots','grid','waves','diagonal','noise'));

select pg_notify('pgrst', 'reload schema');
