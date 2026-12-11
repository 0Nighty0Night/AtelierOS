-- Migracja 0023 - treści redakcyjne (zadanie tygodnia, zadanie miesiąca,
-- wiadomość dnia). Administrator edytuje je z /admin; aplikacja czyta je
-- przy starcie i podmienia wbudowane tłumaczenia.
--
-- Zmiany:
--   • public.editorial_content - jeden wiersz na (kind, language),
--   • RLS: SELECT dla wszystkich zalogowanych, zapis tylko dla adminów.
--
-- UWAGA: jeśli w supabase/migrations/ jest już plik z numerem 0023,
-- zmień nazwę tego pliku przed commitem (np. 0024_editorial.sql).

create table if not exists public.editorial_content (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null
    check (kind in ('weekly_task', 'monthly_task', 'daily_message')),
  language    text not null check (language in ('pl', 'en')),
  title       text check (title is null or char_length(title) <= 120),
  body        text not null check (char_length(body) between 1 and 800),
  updated_by  uuid references auth.users(id) on delete set null,
  updated_at  timestamptz not null default now(),
  unique (kind, language)
);

create index if not exists editorial_content_kind_idx
  on public.editorial_content (kind, language);

alter table public.editorial_content enable row level security;

revoke all on public.editorial_content from anon;
revoke all on public.editorial_content from authenticated;

grant select on public.editorial_content to authenticated;
grant select on public.editorial_content to anon;
grant insert, update, delete on public.editorial_content to authenticated;

-- Wszyscy zalogowani czytają wszystkie wpisy — treści są globalne.
drop policy if exists "editorial read" on public.editorial_content;
create policy "editorial read"
  on public.editorial_content
  for select
  to authenticated
  using (true);

-- anon nie widzi nic, ale bez "permission denied" (spójnie z resztą tabel).
drop policy if exists "editorial anon deny" on public.editorial_content;
create policy "editorial anon deny"
  on public.editorial_content
  for select
  to anon
  using (false);

-- Zapis (insert / update / delete) wyłącznie dla admina.
drop policy if exists "editorial admin write" on public.editorial_content;
create policy "editorial admin write"
  on public.editorial_content
  for all
  to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.is_admin = true
    )
  );

select pg_notify('pgrst', 'reload schema');
