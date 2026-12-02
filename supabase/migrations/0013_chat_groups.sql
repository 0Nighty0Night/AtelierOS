-- ATELIER OS — 0014 chat groups
-- Tworzy tabele potrzebne do czatu grupowego (New group w SocialHub):
--   chat_groups, chat_group_members, chat_group_invites, chat_group_messages
--
-- Objaw bez tej migracji:
--   [social] createGroup: "Could not find the table 'public.chat_groups'
--   in the schema cache"
--
-- Cały plik jest idempotentny — można go uruchomić ponownie bez szkody.
-- Wklej CAŁOŚĆ w Supabase → SQL Editor → Run.
--
-- Wymaga: 0001_init (auth.users) + działającego Supabase Auth.
--
-- KOLEJNOŚĆ MA ZNACZENIE: funkcje public.is_group_member() i
-- public.is_group_invitee() muszą powstać PO tabelach, których dotyczą, bo
-- funkcje LANGUAGE sql są parsowane i walidowane już przy CREATE FUNCTION
-- (check_function_bodies = on). Wersja z funkcją na początku pliku wywalała
-- się na czystej bazie z:
--   ERROR: relation "public.chat_group_members" does not exist
--
-- Uwaga o rekurencji RLS: polityki odwołują się do członkostwa w grupie,
-- a członkostwo jest w `chat_group_members`. Zagnieżdżony EXISTS na tej samej
-- tabeli w polityce RLS kończy się błędem "infinite recursion detected in
-- policy". Dlatego członkostwo sprawdzamy funkcją SECURITY DEFINER
-- (`public.is_group_member`), która czyta tabelę z pominięciem RLS.
-- Z tego samego powodu zaproszenie (`is_group_invitee`) też jest funkcją,
-- a nie podzapytaniem w polityce.

-- =========================================================================
-- 1) TABLES
-- =========================================================================
create table if not exists public.chat_groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 1 and 60),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists chat_groups_created_by_idx
  on public.chat_groups (created_by);

alter table public.chat_groups enable row level security;

-- -------------------------------------------------------------------------
create table if not exists public.chat_group_members (
  group_id uuid not null references public.chat_groups(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner','member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists chat_group_members_user_idx
  on public.chat_group_members (user_id);

alter table public.chat_group_members enable row level security;

-- -------------------------------------------------------------------------
create table if not exists public.chat_group_invites (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.chat_groups(id) on delete cascade,
  invited_user_id uuid not null references auth.users(id) on delete cascade,
  invited_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending','accepted','declined')),
  created_at timestamptz not null default now()
);

-- UWAGA: brak pełnego UNIQUE (group_id, invited_user_id). Wiersz zaproszenia
-- zostaje po `accepted`/`declined`, więc pełny unikat uniemożliwiał ponowne
-- zaproszenie tej samej osoby (insert leciał w 23505, `inviteToGroup`
-- zwracało false, a UI pokazywało tylko „Nie udało się…").
-- Unikalność pilnujemy częściowym indeksem — tylko jedno OCZEKUJĄCE
-- zaproszenie na parę (grupa, użytkownik).
--
-- `drop constraint if exists` jest dla baz, gdzie ten plik uruchomiono już
-- wcześniej z pełnym UNIQUE (nazwa to domyślna nazwa więzu z CREATE TABLE).
alter table public.chat_group_invites
  drop constraint if exists chat_group_invites_group_id_invited_user_id_key;

create unique index if not exists chat_group_invites_pending_uniq
  on public.chat_group_invites (group_id, invited_user_id)
  where status = 'pending';

create index if not exists chat_group_invites_invited_idx
  on public.chat_group_invites (invited_user_id, status);

alter table public.chat_group_invites enable row level security;

-- -------------------------------------------------------------------------
create table if not exists public.chat_group_messages (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.chat_groups(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete cascade,
  content text not null default '',
  image_data text,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists chat_group_messages_group_created_idx
  on public.chat_group_messages (group_id, created_at);

alter table public.chat_group_messages enable row level security;

-- =========================================================================
-- 2) HELPERS: członkostwo i zaproszenie
--    MUSZĄ być po sekcji 1 — patrz nagłówek pliku.
--
--    `search_path = ''` (zamiast `public`) to celowe utwardzenie funkcji
--    SECURITY DEFINER: w ciele nie ma żadnej nazwy niekwalifikowanej
--    (`public.chat_group_members`, `auth.uid()`), więc nie ma ryzyka, że
--    podstawiony obiekt ze schematu zapisywalnego przez użytkownika przejmie
--    uprawnienia właściciela funkcji.
-- =========================================================================
create or replace function public.is_group_member(gid uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.chat_group_members m
    where m.group_id = gid
      and m.user_id = auth.uid()
  );
$$;

revoke all on function public.is_group_member(uuid) from public;
grant execute on function public.is_group_member(uuid) to authenticated;

-- Czy zalogowany użytkownik ma OCZEKUJĄCE zaproszenie do tej grupy?
-- Potrzebne, bo `loadPendingGroupInvites` (social-client.ts) dociąga nazwę
-- grupy po stronie klienta (`from('chat_groups').select('id, name')`), a bez
-- tego zaproszony nie jest jeszcze członkiem — polityka SELECT na
-- `chat_groups` zwracała 0 wierszy i w powiadomieniu lądowało „—" zamiast
-- nazwy grupy.
create or replace function public.is_group_invitee(gid uuid)
returns boolean
language sql
security definer
set search_path = ''
stable
as $$
  select exists (
    select 1
    from public.chat_group_invites i
    where i.group_id = gid
      and i.invited_user_id = auth.uid()
      and i.status = 'pending'
  );
$$;

revoke all on function public.is_group_invitee(uuid) from public;
grant execute on function public.is_group_invitee(uuid) to authenticated;

-- =========================================================================
-- 3) GRANTS — table-level (RLS pilnuje dostępu wierszowego)
-- =========================================================================
revoke all on public.chat_groups from anon;
revoke all on public.chat_groups from authenticated;
grant select, insert, update, delete on table public.chat_groups to authenticated;

revoke all on public.chat_group_members from anon;
revoke all on public.chat_group_members from authenticated;
grant select, insert, delete on table public.chat_group_members to authenticated;

revoke all on public.chat_group_invites from anon;
revoke all on public.chat_group_invites from authenticated;
grant select, insert, update on table public.chat_group_invites to authenticated;

revoke all on public.chat_group_messages from anon;
revoke all on public.chat_group_messages from authenticated;
grant select, insert, update on table public.chat_group_messages to authenticated;

-- =========================================================================
-- 4) POLICIES — chat_groups
-- =========================================================================
-- Trzy przypadki: twórca, członek, oraz zaproszony z oczekującym
-- zaproszeniem (żeby zaproszenie w panelu powiadomień miało nazwę grupy).
drop policy if exists "chat_groups select member" on public.chat_groups;
create policy "chat_groups select member" on public.chat_groups
  for select to authenticated
  using (
    created_by = auth.uid()
    or public.is_group_member(id)
    or public.is_group_invitee(id)
  );

drop policy if exists "chat_groups insert own" on public.chat_groups;
create policy "chat_groups insert own" on public.chat_groups
  for insert to authenticated
  with check (created_by = auth.uid());

drop policy if exists "chat_groups update owner" on public.chat_groups;
create policy "chat_groups update owner" on public.chat_groups
  for update to authenticated
  using (created_by = auth.uid())
  with check (created_by = auth.uid());

drop policy if exists "chat_groups delete owner" on public.chat_groups;
create policy "chat_groups delete owner" on public.chat_groups
  for delete to authenticated
  using (created_by = auth.uid());

-- =========================================================================
-- 5) POLICIES — chat_group_members
-- =========================================================================
drop policy if exists "chat_group_members select" on public.chat_group_members;
create policy "chat_group_members select" on public.chat_group_members
  for select to authenticated
  using (user_id = auth.uid() or public.is_group_member(group_id));

-- Dołączanie do grupy wyłącznie „samego siebie":
--   • twórca dopisuje się jako owner przy tworzeniu grupy,
--   • zaproszony dopisuje się jako member przy akceptacji zaproszenia.
-- Dodawanie innych osób idzie przez `chat_group_invites` (za ich zgodą).
drop policy if exists "chat_group_members insert self" on public.chat_group_members;
create policy "chat_group_members insert self" on public.chat_group_members
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "chat_group_members delete self" on public.chat_group_members;
create policy "chat_group_members delete self" on public.chat_group_members
  for delete to authenticated
  using (user_id = auth.uid());

-- =========================================================================
-- 6) POLICIES — chat_group_invites
-- =========================================================================
drop policy if exists "chat_group_invites select" on public.chat_group_invites;
create policy "chat_group_invites select" on public.chat_group_invites
  for select to authenticated
  using (
    invited_user_id = auth.uid()
    or invited_by = auth.uid()
    or public.is_group_member(group_id)
  );

-- Zapraszać może tylko członek grupy i tylko w swoim imieniu.
-- Po odrzuceniu (`declined`) można zaprosić ponownie — patrz częściowy
-- unikat `chat_group_invites_pending_uniq` w sekcji 1.
drop policy if exists "chat_group_invites insert member" on public.chat_group_invites;
create policy "chat_group_invites insert member" on public.chat_group_invites
  for insert to authenticated
  with check (
    invited_by = auth.uid()
    and public.is_group_member(group_id)
  );

-- Akceptacja / odrzucenie wyłącznie przez zaproszonego.
drop policy if exists "chat_group_invites update invited" on public.chat_group_invites;
create policy "chat_group_invites update invited" on public.chat_group_invites
  for update to authenticated
  using (invited_user_id = auth.uid())
  with check (invited_user_id = auth.uid());

-- =========================================================================
-- 7) POLICIES — chat_group_messages
-- =========================================================================
drop policy if exists "chat_group_messages select member" on public.chat_group_messages;
create policy "chat_group_messages select member" on public.chat_group_messages
  for select to authenticated
  using (public.is_group_member(group_id));

drop policy if exists "chat_group_messages insert member" on public.chat_group_messages;
create policy "chat_group_messages insert member" on public.chat_group_messages
  for insert to authenticated
  with check (
    sender_id = auth.uid()
    and public.is_group_member(group_id)
  );

-- Soft-delete (`deleted_at`) — tylko własne wiadomości, tylko w obrębie grupy.
drop policy if exists "chat_group_messages update own" on public.chat_group_messages;
create policy "chat_group_messages update own" on public.chat_group_messages
  for update to authenticated
  using (sender_id = auth.uid() and public.is_group_member(group_id))
  with check (sender_id = auth.uid() and public.is_group_member(group_id));

-- =========================================================================
-- 8) RELOAD SCHEMATU POSTGREST
-- =========================================================================
select pg_notify('pgrst', 'reload schema');
