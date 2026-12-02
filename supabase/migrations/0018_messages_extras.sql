-- ATELIER OS — 0018 messages extras
-- Uzupełnia schemat, którego oczekuje kod czatu (src/lib/social-client.ts,
-- src/app/api/messages/route.ts, src/app/api/messages/[id]/like/route.ts),
-- a którego nie utworzyły wcześniejsze migracje.
--
-- BRAKUJĄCE ELEMENTY
-- ------------------
-- 1) messages.image_data (text) — kolumna na obrazek w wiadomości DM.
--    Kod ma fallback (`MESSAGE_COLUMNS_LEGACY`) na bazy bez niej, ale
--    dopiero z tą kolumną działa wysyłanie zdjęć w czacie prywatnym.
--    Komentarz w api/messages/route.ts wspomina „migracja 0011” — to
--    nieaktualne (0011_thoughts.sql zajmuje się thoughts). Źródłem prawdy
--    jest ten plik.
--
-- 2) message_likes — serduszka pod wiadomościami DM.
--    Kod: src/app/api/messages/[id]/like/route.ts,
--         loadLikeSummary() w src/app/api/messages/route.ts.
--    Composite PK (message_id, user_id) → unikalność naturalna + insert
--    na duplikacie zwraca 23505, co like/route.ts traktuje jako „już
--    polubione”, a nie jako błąd 500.
--
-- 3) chat_hidden_conversations — ukrywanie rozmów.
--    Kod: hideConversation / unhideConversation / loadHiddenConversationIds
--         w src/lib/social-client.ts (upsert po (user_id, peer_id)).
--
-- 4) chat_hidden_messages — ukrywanie pojedynczych wiadomości.
--    Kod: hideMessage / loadHiddenMessageIds w src/lib/social-client.ts
--         (upsert po (user_id, message_id)).
--
-- Wymaga: 0001_init.sql (auth.users) + 0009_social.sql (public.messages).
-- Idempotentna — można uruchomić wielokrotnie.

-- =========================================================================
-- 1) messages.image_data
-- =========================================================================
alter table public.messages
  add column if not exists image_data text;

-- =========================================================================
-- 2) message_likes
-- =========================================================================
create table if not exists public.message_likes (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);

create index if not exists message_likes_message_idx
  on public.message_likes (message_id, created_at);

alter table public.message_likes enable row level security;
revoke all on public.message_likes from anon;
revoke all on public.message_likes from authenticated;
grant select, insert, delete on table public.message_likes to authenticated;

-- Podgląd: widzi tylko uczestnik rozmowy. Subzapytanie respektuje RLS
-- na public.messages (0009_social), więc automatycznie zawęża się do
-- wiadomości, których użytkownik jest nadawcą lub odbiorcą.
drop policy if exists "message_likes select participant" on public.message_likes;
create policy "message_likes select participant" on public.message_likes
  for select to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_likes.message_id
        and (m.sender_id = auth.uid() or m.recipient_id = auth.uid())
    )
  );

drop policy if exists "message_likes insert own" on public.message_likes;
create policy "message_likes insert own" on public.message_likes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.messages m
      where m.id = message_likes.message_id
        and (m.sender_id = auth.uid() or m.recipient_id = auth.uid())
    )
  );

drop policy if exists "message_likes delete own" on public.message_likes;
create policy "message_likes delete own" on public.message_likes
  for delete to authenticated
  using (user_id = auth.uid());

-- =========================================================================
-- 3) chat_hidden_conversations
-- =========================================================================
create table if not exists public.chat_hidden_conversations (
  user_id    uuid not null references auth.users(id) on delete cascade,
  peer_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, peer_id)
);

create index if not exists chat_hidden_conversations_user_idx
  on public.chat_hidden_conversations (user_id);

alter table public.chat_hidden_conversations enable row level security;
revoke all on public.chat_hidden_conversations from anon;
revoke all on public.chat_hidden_conversations from authenticated;
grant select, insert, delete on table public.chat_hidden_conversations to authenticated;

-- `for all` obejmuje SELECT/INSERT/UPDATE/DELETE; upsert z klienta
-- (hideConversation) korzysta z INSERT+UPDATE — oba wymagają `with check`.
drop policy if exists "chat_hidden_conversations all own" on public.chat_hidden_conversations;
create policy "chat_hidden_conversations all own" on public.chat_hidden_conversations
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- =========================================================================
-- 4) chat_hidden_messages
-- =========================================================================
create table if not exists public.chat_hidden_messages (
  user_id    uuid not null references auth.users(id) on delete cascade,
  message_id uuid not null references public.messages(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, message_id)
);

create index if not exists chat_hidden_messages_user_idx
  on public.chat_hidden_messages (user_id);

alter table public.chat_hidden_messages enable row level security;
revoke all on public.chat_hidden_messages from anon;
revoke all on public.chat_hidden_messages from authenticated;
grant select, insert, delete on table public.chat_hidden_messages to authenticated;

drop policy if exists "chat_hidden_messages all own" on public.chat_hidden_messages;
create policy "chat_hidden_messages all own" on public.chat_hidden_messages
  for all to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- =========================================================================
-- RELOAD SCHEMATU POSTGREST
-- =========================================================================
select pg_notify('pgrst', 'reload schema');
