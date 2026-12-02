-- 0011_message_media_and_likes.sql
--
-- Dwie rzeczy dla prywatnych wiadomości:
--
--   1. `messages.image_data` — data URL `data:image/…;base64,…`.
--      Zdjęcie trzymane inline (a nie w Storage) sprawia, że całe
--      `GET /api/messages?with=…` to jeden round-trip: bez bucketu, bez
--      signed URL, bez obsługi wygasania. Wystarczy na typowe zdjęcie
--      pracy (JPEG po kompresji ~100-300 KB).
--
--   2. `message_likes` — wiersz per (message, user). Serduszko pod każdą
--      bańką w panelu czatu, widoczne dla obu stron.
--
-- Oba dodatki są addytywne, `if not exists`. Migracja jest idempotentna.
--
-- UWAGA 1: jeśli Twoja tabela `messages` ma WŁASNY constraint na `content`
-- typu `CHECK (length(content) > 0)` — pod inną nazwą niż
-- `messages_content_check`, `messages_content_nonempty` ani
-- `messages_content_or_image_check` — usuń go ręcznie:
--
--     alter table public.messages drop constraint <twoja_nazwa>;
--
-- i uruchom ten plik ponownie. Bez tego wiadomość "tylko zdjęcie" zostanie
-- odrzucona przez stary constraint.
--
-- UWAGA 2: jeśli w `messages` są już wiersze z pustym `content`
-- i `image_data IS NULL`, dodanie constraintu z sekcji 1 wywali się
-- z "check constraint … is violated by some row". Aplikacja takich
-- wiadomości nie wstawia (patrz `createMessageSchema`), więc na zdrowych
-- danych problem nie występuje — ale przy wątpliwościach zrób najpierw
-- `update public.messages set content = '(empty)' where length(btrim(content)) = 0;`.

-- 1) Zdjęcie -------------------------------------------------------------

alter table public.messages
  add column if not exists image_data text;

-- Wiadomość musi nieść *coś*: tekst albo zdjęcie.
-- Kolejność: najpierw drop kilku prawdopodobnych nazw (idempotentnie), potem
-- add własnego. Dzięki temu wielokrotne uruchomienie pliku jest bezpieczne.

alter table public.messages
  drop constraint if exists messages_content_check;
alter table public.messages
  drop constraint if exists messages_content_nonempty;
alter table public.messages
  drop constraint if exists messages_content_or_image_check;

alter table public.messages
  add constraint messages_content_or_image_check
  check (length(btrim(content)) > 0 or image_data is not null);

-- 2) Polubienia wiadomości ----------------------------------------------

create table if not exists public.message_likes (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint message_likes_pkey primary key (message_id, user_id)
);

create index if not exists message_likes_message_id_idx
  on public.message_likes (message_id);

-- 3) GRANT-y — table-level pattern co w 0001_init.sql -------------------
--
--    `authenticated`: select (widzi liczniki cudzych polubień), insert
--    (klik w serduszko), delete (cofnięcie). Brak `update` — polubienie
--    to toggle insert/delete, nigdy nie modyfikujemy istniejącego wiersza.
--
--    `anon`: BRAK grantów. To celowe — polubienia wiadomości są prywatne,
--    a frontend nigdy nie pyta tej tabeli bezpośrednio (rozmawia wyłącznie
--    z `/api/messages/[id]/like`, który chodzi z service_role). Bez grantu
--    anon dostaje `permission denied` zamiast pustego wyniku — lepiej, bo
--    nie ujawnia nawet istnienia tabeli.
--
--    W przeciwieństwie do 0001 (profiles, gallery_items), gdzie anon ma
--    `grant select` + politykę `anon_deny … using (false)` jako wyraz
--    "graceful empty result during session race", tutaj takiego wyścigu
--    nie ma — aplikacja nie dotyka message_likes z anon key.

revoke all on table public.message_likes from anon;
revoke all on table public.message_likes from authenticated;

grant select, insert, delete on table public.message_likes to authenticated;

-- 4) RLS + polityki -----------------------------------------------------

alter table public.message_likes enable row level security;

-- anon nie potrzebuje polityki: nie ma grantu, więc RLS w ogóle się dla
-- niego nie odpala. Sprzątamy natomiast ewentualną politykę `anon_deny`
-- z wcześniejszych wersji tej migracji (gdzie anon jeszcze miał grant
-- SELECT i polityka nie była martwa). Bez tego dropu, przy re-użyciu
-- migracji na istniejącej bazie, stara polityka zostałaby w schemacie.
drop policy if exists "message_likes_anon_deny" on public.message_likes;

-- Tylko dwaj uczestnicy rozmowy widzą polubienia wiadomości, która do niej
-- należy. Kolumny są jawnie kwalifikowane (`message_likes.message_id`,
-- `message_likes.user_id`) — bez tego dopisanie kolumny `message_id` do
-- `public.messages` w przyszłej migracji zamieniłoby tę politykę w
-- `column reference is ambiguous`.

drop policy if exists "message_likes_select_participants"
  on public.message_likes;
create policy "message_likes_select_participants"
  on public.message_likes for select
  to authenticated
  using (
    exists (
      select 1
      from public.messages m
      where m.id = message_likes.message_id
        and (m.sender_id = auth.uid() or m.recipient_id = auth.uid())
    )
  );

drop policy if exists "message_likes_insert_own" on public.message_likes;
create policy "message_likes_insert_own"
  on public.message_likes for insert
  to authenticated
  with check (
    message_likes.user_id = auth.uid()
    and exists (
      select 1
      from public.messages m
      where m.id = message_likes.message_id
        and (m.sender_id = auth.uid() or m.recipient_id = auth.uid())
    )
  );

drop policy if exists "message_likes_delete_own" on public.message_likes;
create policy "message_likes_delete_own"
  on public.message_likes for delete
  to authenticated
  using (message_likes.user_id = auth.uid());

-- PostgREST cache'uje schemę; bez tego nowa tabela/kolumna są niewidoczne dla
-- `.from(...)` do najbliższego restartu kontenera.
select pg_notify('pgrst', 'reload schema');
