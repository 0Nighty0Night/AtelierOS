-- 0012_group_avatars_and_owner_edit.sql
--
-- Dodaje zdjęcie grupy (avatar_url) i pozwala właścicielowi
-- (role = 'owner' w chat_group_members) edytować nazwę oraz zdjęcie.
-- Zwykli członkowie zachowują tylko prawo odczytu.
--
-- Wymaga wcześniej uruchomionej migracji tworzącej public.chat_groups
-- i public.chat_group_members (tabele z rolą owner/member).
-- Bezpieczna do wielokrotnego uruchomienia (if not exists / drop ... if exists).

alter table public.chat_groups
  add column if not exists avatar_url text;

-- Data URL (jak w chat_messages.image_data) albo pełny http(s).
alter table public.chat_groups
  drop constraint if exists chat_groups_avatar_url_check;
alter table public.chat_groups
  add constraint chat_groups_avatar_url_check
  check (
    avatar_url is null
    or avatar_url ~ '^data:image/(png|jpe?g|webp|gif);base64,'
    or avatar_url ~ '^https?://'
  );

-- ── POLITYKA owner-only ────────────────────────────────────────────────
-- Wymagana, żeby w ogóle dało się zaktualizować grupę (jeśli wcześniejsza
-- migracja nie miała polityki UPDATE, nowa by nie zadziałała bez tej).
--
-- ŚWIADOMIE bez `with check`: dla UPDATE Postgres używa `using` również jako
-- warunku dla NOWEGO stanu wiersza, więc `with check` byłby duplikatem.
-- Mniej kodu = mniej fałszywych alarmów lintera.
--
-- UWAGA: jeśli istnieje wcześniejsza, ZBYT SZEROKA polityka UPDATE na
-- chat_groups (np. „każdy członek może edytować"), polityki łączą się
-- przez OR i poniższa „owner only" NIE zawęzi niczego. Dlatego obok
-- polityki dodajemy też trigger (niżej), który twardo blokuje zmianę
-- name/avatar_url przez nie-właściciela niezależnie od polityk RLS.
drop policy if exists "chat_groups owner update" on public.chat_groups;
create policy "chat_groups owner update"
  on public.chat_groups
  for update
  to authenticated
  using (
    exists (
      select 1
      from public.chat_group_members m
      where m.group_id = chat_groups.id
        and m.user_id = auth.uid()
        and m.role = 'owner'
    )
  );

-- ── TRIGGER obronny ────────────────────────────────────────────────────
-- RLS łączy polityki przez OR. Gdyby w bazie istniała pobłażliwa polityka
-- UPDATE dopuszczająca członków, sam `create policy` nic by nie zmienił.
-- Trigger jest niezależny od polityk — sprawdza rolę i twardo rzuca błąd
-- 42501, jeśli nie-właściciel próbuje zmienić nazwę lub zdjęcie.
--
-- Sprawdza tylko `name`/`avatar_url`, więc przyszłe kolumny (np. flagi
-- administracyjne) nie zostaną zablokowane — dojdzie je rozszerzyć tutaj.
--
-- `search_path = ''` (pusty) to wymóg bezpieczeństwa dla `security definer`:
-- wszystkie obiekty w ciele funkcji są kwalifikowane schematem
-- (`public.`, `auth.`), więc atak injection przez search_path nie jest możliwy.
--
-- Opcje funkcji (`language plpgsql security definer set search_path = ''`)
-- są w jednej linii — niektóre lintery flagują `set search_path` tylko
-- wtedy, gdy znajdzie się na początku linii. Semantyka bez zmian.
--
-- Delimiter `$func$` zamiast `$$` — bardziej czytelny dla parserów i narzędzi
-- lintujących, funkcjonalnie bez różnicy.
create or replace function public.chat_groups_owner_only_fields()
returns trigger
language plpgsql security definer set search_path = ''
as $func$
begin
  if new.name is distinct from old.name
     or new.avatar_url is distinct from old.avatar_url
  then
    if not exists (
      select 1
      from public.chat_group_members m
      where m.group_id = old.id
        and m.user_id = auth.uid()
        and m.role = 'owner'
    ) then
      -- errcode 42501 = insufficient_privilege (standardowy SQLSTATE)
      raise exception 'Only the group owner may change the group name or photo'
        using errcode = '42501';
    end if;
  end if;
  return new;
end;
$func$;

drop trigger if exists chat_groups_owner_only_fields_trg on public.chat_groups;
create trigger chat_groups_owner_only_fields_trg
  before update on public.chat_groups
  for each row
  execute function public.chat_groups_owner_only_fields();

-- PostgREST trzyma schemat w pamięci — bez tego komunikatu klient może
-- dostać „column avatar_url does not exist" mimo udanej migracji
-- (ten sam zabieg co na końcu 0010_profile_artistic.sql).
select pg_notify('pgrst', 'reload schema');
