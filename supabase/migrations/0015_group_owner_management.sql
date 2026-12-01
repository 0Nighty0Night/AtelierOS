-- 0015_group_owner_management.sql
--
-- Pozwala założycielowi grupy (chat_groups.created_by = auth.uid())
-- zarządzać członkami oraz usunąć całą grupę.
--
-- UWAGA: polityki są addytywne (OR), więc istniejące reguły pozostają
-- w mocy — ten plik niczego nie odbiera. Jeśli Twoje tabele mają inne nazwy
-- kolumn niż przyjęte w kodzie (group_id, user_id, created_by), popraw
-- odpowiednio poniższe warunki.
--
-- Zależności: tabele public.chat_groups, public.chat_group_members,
-- public.chat_group_invites, public.chat_group_messages muszą już istnieć
-- (migracja, która je tworzy, nie jest częścią tego pliku).
--
-- Uruchom w Supabase → SQL Editor.

-- ---------------------------------------------------------------- helpers --

-- Sprawdza, czy bieżący użytkownik jest założycielem wskazanej grupy.
-- `security definer`, żeby uniknąć rekurencji RLS przy sprawdzaniu polityki
-- na tabeli, która sama wymaga odczytu chat_groups.
create or replace function public.is_group_owner(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.chat_groups g
    where g.id = gid
      and g.created_by = auth.uid()
  );
$$;

revoke all on function public.is_group_owner(uuid) from public;
grant execute on function public.is_group_owner(uuid) to authenticated;

-- ------------------------------------------------- chat_group_members ------

-- Właściciel może dopisywać członków bezpośrednio z panelu.
drop policy if exists "group members insert by owner"
  on public.chat_group_members;
create policy "group members insert by owner"
  on public.chat_group_members
  for insert
  to authenticated
  with check (public.is_group_owner(group_id));

-- Właściciel może wyrzucać członków; każdy może usunąć siebie (leaveGroup).
drop policy if exists "group members delete by owner or self"
  on public.chat_group_members;
create policy "group members delete by owner or self"
  on public.chat_group_members
  for delete
  to authenticated
  using (public.is_group_owner(group_id) or user_id = auth.uid());

-- ------------------------------------------------- chat_group_invites ------

-- Potrzebne, żeby deleteGroup() mógł wyczyścić zaproszenia przed usunięciem
-- grupy (gdy FK nie ma ON DELETE CASCADE).
drop policy if exists "group invites delete by owner"
  on public.chat_group_invites;
create policy "group invites delete by owner"
  on public.chat_group_invites
  for delete
  to authenticated
  using (public.is_group_owner(group_id));

-- ------------------------------------------------- chat_group_messages -----

-- Potrzebne, żeby deleteGroup() mógł wyczyścić historię grupy.
drop policy if exists "group messages delete by owner"
  on public.chat_group_messages;
create policy "group messages delete by owner"
  on public.chat_group_messages
  for delete
  to authenticated
  using (public.is_group_owner(group_id));

-- --------------------------------------------------------- chat_groups ------

-- Twarde usunięcie grupy przez założyciela.
drop policy if exists "groups delete by owner"
  on public.chat_groups;
create policy "groups delete by owner"
  on public.chat_groups
  for delete
  to authenticated
  using (created_by = auth.uid());

select pg_notify('pgrst', 'reload schema');
