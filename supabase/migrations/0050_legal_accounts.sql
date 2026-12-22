-- 0050_legal_accounts.sql
--
-- Storage for the legal part of the site. Backward compatible with the
-- deployed app: nothing here is required by the old code.
--
--   account_declarations  self-declared birth date and accepted terms version
--   legal_requests        reports of content, appeals, complaints, privacy
--                         requests and other contact (DSA art. 11, 12, 16)
--   moderation_decisions  statements of reasons for the affected user
--                         (DSA art. 17)
--
-- All three are server-only: no grants and no policies for browser roles.
-- A birth date in `profiles` would be readable by every signed-in user.
--
-- Idempotent.

create table if not exists public.account_declarations (
  user_id uuid primary key references auth.users(id) on delete cascade,
  birth_date date,
  terms_version text check (length(terms_version) <= 40),
  accepted_at timestamptz,
  refused_at timestamptz,
  created_at timestamptz not null default now(),
  -- A refusal (under 16) keeps only the moment, never the date of a child.
  constraint account_declarations_state_check check (
    (refused_at is null and birth_date is not null and terms_version is not null and accepted_at is not null)
    or (refused_at is not null and birth_date is null and accepted_at is null)
  ),
  -- One day of slack: the user's local date can be ahead of UTC.
  constraint account_declarations_age_check check (
    birth_date is null or (
      birth_date >= date '1900-01-01'
      and birth_date <= ((accepted_at at time zone 'UTC')::date + 1 - interval '16 years')::date
    )
  )
);

create table if not exists public.legal_requests (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('content', 'appeal', 'complaint', 'privacy', 'other')),
  category text check (category in ('child_safety', 'illegal', 'copyright', 'harassment', 'privacy', 'sexual', 'violence', 'spam', 'other')),
  target_url text check (length(target_url) <= 1000),
  message text not null check (length(message) between 10 and 4000),
  contact_name text check (length(contact_name) <= 120),
  contact_email text check (length(contact_email) <= 254),
  language text not null default 'pl' check (language in ('pl', 'en')),
  requester_id uuid references auth.users(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  response text check (length(response) <= 4000),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null
);
create index if not exists legal_requests_status_created_idx on public.legal_requests (status, created_at desc);
create index if not exists legal_requests_requester_idx on public.legal_requests (requester_id, created_at desc);
create index if not exists legal_requests_resolved_by_idx on public.legal_requests (resolved_by);

create table if not exists public.moderation_decisions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  action text not null check (action in ('post_removed', 'posts_removed', 'comment_removed', 'account_suspended', 'contest_disqualified')),
  ground text not null check (ground in ('terms', 'law')),
  reason text not null check (length(reason) between 3 and 1000),
  excerpt text check (length(excerpt) <= 300),
  admin_id uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);
create index if not exists moderation_decisions_user_idx on public.moderation_decisions (user_id, created_at desc);
create index if not exists moderation_decisions_admin_idx on public.moderation_decisions (admin_id);

alter table public.account_declarations enable row level security;
alter table public.legal_requests enable row level security;
alter table public.moderation_decisions enable row level security;
revoke all on public.account_declarations, public.legal_requests, public.moderation_decisions from anon, authenticated;
grant select, insert, update, delete on public.account_declarations, public.legal_requests, public.moderation_decisions to service_role;

-- An account that declared an age below the minimum becomes read-only, also
-- for writes that go straight from the browser to the database.
create or replace function public.enforce_not_banned()
returns trigger
language plpgsql
security definer
set search_path to ''
as $$
begin
  if exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.is_banned = true
  ) then
    raise exception 'Konto jest zbanowane.' using errcode = '42501';
  end if;
  if exists (
    select 1 from public.account_declarations d
    where d.user_id = auth.uid() and d.refused_at is not null
  ) then
    raise exception 'Konto nie spełnia wymogu wieku.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_not_banned() from public, anon, authenticated;
