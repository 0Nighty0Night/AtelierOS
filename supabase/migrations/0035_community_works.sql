-- 0035_community_works.sql
--
-- PR-W5 (plan: Sektory 14 i 21.3). Praca udostępniona do ludzkiej krytyki
-- w wariancie Community. Obraz NIE jest kopiowany: `gallery_item_id` wskazuje
-- zdjęcie z galerii autora (opcja B). Usunięcie zdjęcia z galerii usuwa
-- udostępnienie razem z ocenami.
--
-- `status`: 'open' — można oceniać; 'closed' — tylko do obejrzenia
-- (autor tak wybrał albo praca zebrała 25 ocen, patrz 0036).
--
-- Zapis wyłącznie przez /api/community/works (service_role) — klient ma
-- tylko SELECT (CLAUDE.md: treść widoczna dla innych idzie przez API).
-- Idempotentna.

create table if not exists public.community_works (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  gallery_item_id uuid not null unique
    references public.gallery_items (id) on delete cascade,
  caption text not null default '' check (char_length(caption) <= 2000),
  medium text check (medium is null or char_length(medium) <= 40),
  status text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists community_works_created_idx
  on public.community_works (created_at desc);
create index if not exists community_works_user_idx
  on public.community_works (user_id, created_at desc);

-- Obrona w głąb: zdjęcie musi należeć do autora pracy (API sprawdza to samo).
create or replace function public.community_work_owns_image()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.gallery_items g
    where g.id = new.gallery_item_id and g.user_id = new.user_id
  ) then
    raise exception 'image_not_owned' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;

revoke all on function public.community_work_owns_image() from public;

drop trigger if exists trg_community_work_owns_image on public.community_works;
create trigger trg_community_work_owns_image
  before insert or update of gallery_item_id, user_id, status, caption, medium
  on public.community_works
  for each row execute function public.community_work_owns_image();

alter table public.community_works enable row level security;

drop policy if exists "community_works read all" on public.community_works;
create policy "community_works read all" on public.community_works
  for select to authenticated using (true);

revoke all on public.community_works from anon;
revoke insert, update, delete on public.community_works from authenticated;
