-- ATELIER OS — 0019 chat hidden

-- Uzupełnia schemat o tabele do ukrywania rozmów i pojedynczych wiadomości

-- po stronie klienta (src/lib/social-client.ts → hideConversation,

-- unhideConversation, loadHiddenConversationIds, hideMessage,

-- loadHiddenMessageIds).

--

-- Dlaczego osobny plik, a nie dopisek do 0018:

--   `messages.image_data` i `message_likes` są już w

--   `0018_message_media_and_likes.sql` (dawniej 0012_message_media_and_likes).

--   Tutaj tylko dwie brakujące tabele, żeby uniknąć duplikatów.

--

-- Wymaga: 0001_init.sql (auth.users), 0009_social.sql (public.messages).

-- Idempotentna — można uruchomić wielokrotnie.

--

-- Uwaga o `upsert`:

--   `hideConversation`/`hideMessage` w social-client.ts robią `.upsert(...)`,

--   co w Postgresie przekłada się na `INSERT … ON CONFLICT DO UPDATE`.

--   Taka instrukcja wymaga JEDNOCZEŚNIE `insert` i `update` na tabeli,

--   dlatego granty niżej zawierają oba. `unhideConversation` woła

--   `.delete()` — stąd `delete`. `loadHidden…Ids` robi `.select()` — stąd

--   `select`.



-- =========================================================================

-- 1) chat_hidden_conversations — ukrywanie całych rozmów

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

grant select, insert, update, delete

  on table public.chat_hidden_conversations to authenticated;



drop policy if exists "chat_hidden_conversations all own"

  on public.chat_hidden_conversations;

create policy "chat_hidden_conversations all own"

  on public.chat_hidden_conversations

  for all to authenticated

  using (user_id = auth.uid())

  with check (user_id = auth.uid());



-- =========================================================================

-- 2) chat_hidden_messages — ukrywanie pojedynczych wiadomości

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

grant select, insert, update, delete

  on table public.chat_hidden_messages to authenticated;



drop policy if exists "chat_hidden_messages all own"

  on public.chat_hidden_messages;

create policy "chat_hidden_messages all own"

  on public.chat_hidden_messages

  for all to authenticated

  using (user_id = auth.uid())

  with check (user_id = auth.uid());



-- =========================================================================

-- RELOAD SCHEMATU POSTGREST

-- =========================================================================

select pg_notify('pgrst', 'reload schema');
