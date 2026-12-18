-- 0043_admin_tools.sql
-- Narzędzia administratora: dziennik działań, notatki moderatorskie
-- i ogłoszenia dla wszystkich użytkowników.
--
-- Wszystkie trzy tabele są dostępne WYŁĄCZNIE przez route handlery
-- (service_role): RLS włączone, brak polityk, odebrane uprawnienia.

create table if not exists public.admin_actions (
  id          uuid primary key default gen_random_uuid(),
  admin_id    uuid references auth.users (id) on delete set null,
  action      text not null check (char_length(action) <= 60),
  target_type text check (target_type is null or char_length(target_type) <= 30),
  target_id   text check (target_id is null or char_length(target_id) <= 80),
  meta        jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists admin_actions_created_idx
  on public.admin_actions (created_at desc);
create index if not exists admin_actions_target_idx
  on public.admin_actions (target_id, created_at desc);

create table if not exists public.admin_notes (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  admin_id   uuid references auth.users (id) on delete set null,
  body       text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists admin_notes_user_idx
  on public.admin_notes (user_id, created_at desc);

create table if not exists public.site_announcements (
  id         uuid primary key default gen_random_uuid(),
  message    text not null check (char_length(message) between 1 and 280),
  level      text not null default 'info'
             check (level in ('info', 'success', 'warning')),
  active     boolean not null default true,
  ends_at    timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists site_announcements_active_idx
  on public.site_announcements (active, created_at desc);

alter table public.admin_actions enable row level security;
alter table public.admin_notes enable row level security;
alter table public.site_announcements enable row level security;

revoke all on public.admin_actions from anon, authenticated;
revoke all on public.admin_notes from anon, authenticated;
revoke all on public.site_announcements from anon, authenticated;

select pg_notify('pgrst', 'reload schema');
