-- 0044_public_portfolio.sql
-- Publiczne portfolio (/portfolio/[id]) — widoczne dla gości TYLKO za zgodą
-- właściciela. Domyślnie wyłączone. Przełącznik zmienia wyłącznie
-- POST /api/profile/portfolio (service_role); klient może go tylko czytać.
alter table public.profiles
  add column if not exists portfolio_public boolean not null default false;

grant select (portfolio_public) on public.profiles to authenticated;
