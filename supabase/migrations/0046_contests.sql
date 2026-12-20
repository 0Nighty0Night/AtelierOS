-- 0046_contests.sql
-- Konkursy: admin tworzy konkurs w kreatorze (szkic), publikuje go jednym
-- przełącznikiem, a każdy zalogowany wrzuca JEDNĄ pracę i ocenia cudze
-- gwiazdkami 1–5. Ranking i top 3 liczy widok `contest_entry_scores`.
--
-- Dostęp WYŁĄCZNIE przez route handlery (service_role), jak w 0043:
-- RLS włączone, brak polityk, odebrane uprawnienia anon/authenticated.
-- Dzięki temu szkic konkursu nie wycieknie przez PostgREST — o tym, co
-- widać publicznie, decyduje API (`status <> 'draft'`).
--
-- Zasady, których nie da się obejść z API (pilnują ich triggery z blokadą
-- wiersza konkursu):
--   • jedna praca na osobę w konkursie (unique),
--   • zgłoszenia tylko w opublikowanym konkursie, między starts_at
--     a submissions_end_at, i nie od zbanowanych,
--   • głos tylko w opublikowanym konkursie, między starts_at
--     a voting_end_at, nie na własną pracę i nie od zbanowanych.

create table if not exists public.contests (
  id                 uuid primary key default gen_random_uuid(),
  slug               text not null unique
                     check (char_length(slug) between 3 and 60
                            and slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title              text not null check (char_length(title) between 3 and 120),
  topic              text not null default '' check (char_length(topic) <= 120),
  tagline            text not null default '' check (char_length(tagline) <= 200),
  description        text not null default '' check (char_length(description) <= 4000),
  rules              text not null default '' check (char_length(rules) <= 4000),
  prize              text not null default '' check (char_length(prize) <= 300),
  cover_image        text check (cover_image is null
                                 or (char_length(cover_image) <= 7000000
                                     and cover_image ~ '^data:image/(png|jpe?g|webp);base64,')),
  status             text not null default 'draft'
                     check (status in ('draft', 'published', 'closed')),
  show_on_landing    boolean not null default true,
  -- true → średnie i ranking widać dopiero po końcu głosowania
  hide_scores        boolean not null default false,
  starts_at          timestamptz not null default now(),
  submissions_end_at timestamptz not null,
  voting_end_at      timestamptz not null,
  published_at       timestamptz,
  created_by         uuid references auth.users (id) on delete set null,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint contests_dates_ok check (
    submissions_end_at > starts_at and voting_end_at >= submissions_end_at
  )
);
create index if not exists contests_public_idx
  on public.contests (status, starts_at desc);

create table if not exists public.contest_entries (
  id          uuid primary key default gen_random_uuid(),
  contest_id  uuid not null references public.contests (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  title       text not null default '' check (char_length(title) <= 80),
  note        text not null default '' check (char_length(note) <= 500),
  -- kopia obrazu: usunięcie zdjęcia z galerii nie psuje konkursu
  image_data  text not null
              check (char_length(image_data) <= 7000000
                     and image_data ~ '^data:image/(png|jpe?g|webp|gif);base64,'),
  created_at  timestamptz not null default now(),
  constraint contest_entries_one_per_user unique (contest_id, user_id)
);
create index if not exists contest_entries_contest_idx
  on public.contest_entries (contest_id, created_at desc);
create index if not exists contest_entries_user_idx
  on public.contest_entries (user_id);

create table if not exists public.contest_votes (
  entry_id   uuid not null references public.contest_entries (id) on delete cascade,
  voter_id   uuid not null references auth.users (id) on delete cascade,
  stars      smallint not null check (stars between 1 and 5),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (entry_id, voter_id)
);
create index if not exists contest_votes_voter_idx
  on public.contest_votes (voter_id);

-- updated_at ---------------------------------------------------------------

create or replace function public.contests_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.status <> 'draft' and new.published_at is null then
    new.published_at := now();
  end if;
  return new;
end;
$$;
revoke all on function public.contests_touch() from public;

drop trigger if exists contests_touch on public.contests;
create trigger contests_touch
  before insert or update on public.contests
  for each row execute function public.contests_touch();

-- Zgłoszenie pracy -----------------------------------------------------------

create or replace function public.enforce_contest_entry()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  c record;
begin
  -- FOR SHARE: admin nie zamknie konkursu w połowie wstawiania
  select status, starts_at, submissions_end_at into c
    from public.contests where id = new.contest_id for share;
  if not found then
    raise exception 'contest_not_found' using errcode = '23503';
  end if;
  if c.status <> 'published' or now() < c.starts_at or now() >= c.submissions_end_at then
    raise exception 'submissions_closed' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles p
             where p.id = new.user_id and p.is_banned) then
    raise exception 'banned' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_contest_entry() from public;

drop trigger if exists enforce_contest_entry on public.contest_entries;
create trigger enforce_contest_entry
  before insert on public.contest_entries
  for each row execute function public.enforce_contest_entry();

-- Głos -----------------------------------------------------------------------

create or replace function public.enforce_contest_vote()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  e record;
begin
  select ce.user_id, c.status, c.starts_at, c.voting_end_at into e
    from public.contest_entries ce
    join public.contests c on c.id = ce.contest_id
   where ce.id = new.entry_id
     for share of c;
  if not found then
    raise exception 'entry_not_found' using errcode = '23503';
  end if;
  if e.user_id = new.voter_id then
    raise exception 'own_entry' using errcode = '42501';
  end if;
  if e.status <> 'published' or now() < e.starts_at or now() >= e.voting_end_at then
    raise exception 'voting_closed' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles p
             where p.id = new.voter_id and p.is_banned) then
    raise exception 'banned' using errcode = '42501';
  end if;
  new.updated_at := now();
  return new;
end;
$$;
revoke all on function public.enforce_contest_vote() from public;

drop trigger if exists enforce_contest_vote on public.contest_votes;
create trigger enforce_contest_vote
  before insert or update on public.contest_votes
  for each row execute function public.enforce_contest_vote();

-- Wyniki ---------------------------------------------------------------------
-- `score` to średnia „wygładzona” (Bayes): do głosów dokładamy 3 wirtualne
-- głosy po 3 gwiazdki. Praca z jedną piątką nie wyprzedzi pracy z
-- dwudziestoma ocenami 4,8 — ranking jest uczciwszy przy małej liczbie głosów.

create or replace view public.contest_entry_scores
with (security_invoker = true) as
select
  ce.id         as entry_id,
  ce.contest_id,
  ce.user_id,
  ce.created_at,
  count(v.voter_id)::int                       as vote_count,
  round(avg(v.stars)::numeric, 2)              as avg_stars,
  round(((coalesce(sum(v.stars), 0) + 9)::numeric
         / (count(v.voter_id) + 3)), 4)        as score
from public.contest_entries ce
left join public.contest_votes v on v.entry_id = ce.id
group by ce.id;

-- Uprawnienia ----------------------------------------------------------------

alter table public.contests enable row level security;
alter table public.contest_entries enable row level security;
alter table public.contest_votes enable row level security;

revoke all on public.contests from anon, authenticated;
revoke all on public.contest_entries from anon, authenticated;
revoke all on public.contest_votes from anon, authenticated;
revoke all on public.contest_entry_scores from anon, authenticated;

select pg_notify('pgrst', 'reload schema');
