-- 0027_reports.sql
--
-- Zgłoszenia treści (PR-S2). Użytkownik zgłasza post z menu „⋯" w PostCard,
-- admin przegląda otwarte zgłoszenia w /admin i zamyka je (usuwając post
-- albo odrzucając zgłoszenie).
--
-- Numer 0027 (a nie 0024 z pierwotnego planu): 0025 i 0026 są już na
-- produkcji, więc kolejność plików = kolejność wdrożeń.
--
-- Zapis idzie przez POST /api/reports (ban-check + rate-limit), odczyt
-- i zamykanie przez /api/admin/reports (service_role). RLS i trigger poniżej
-- to druga linia obrony na wypadek bezpośredniego zapytania z klienta.

create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts (id) on delete cascade,
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reason      text check (reason is null or char_length(reason) <= 500),
  status      text not null default 'open'
              check (status in ('open', 'resolved', 'dismissed')),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users (id) on delete set null,
  -- Jedno zgłoszenie tego samego posta na osobę — ponowne kliknięcie
  -- „Zgłoś" nie mnoży wierszy (API traktuje konflikt jako sukces).
  unique (post_id, reporter_id)
);

create index if not exists reports_open_idx
  on public.reports (created_at desc) where status = 'open';

alter table public.reports enable row level security;

drop policy if exists "reports insert own" on public.reports;
create policy "reports insert own" on public.reports
  for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and status = 'open'
    and not public.is_current_user_banned()
  );

drop policy if exists "reports select own or admin" on public.reports;
create policy "reports select own or admin" on public.reports
  for select to authenticated
  using (reporter_id = auth.uid() or public.is_current_user_admin());

revoke all on public.reports from anon;

drop trigger if exists trg_block_banned on public.reports;
create trigger trg_block_banned
  before insert on public.reports
  for each row execute function public.enforce_not_banned();

select pg_notify('pgrst', 'reload schema');
