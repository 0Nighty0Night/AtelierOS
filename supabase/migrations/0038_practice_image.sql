-- Zdjęcie do wpisu praktyki (prywatne; RLS „practice all own" już obowiązuje,
-- granty są na poziomie tabeli, więc nowa kolumna nie wymaga osobnego grantu).
alter table public.practice_sessions
  add column if not exists image_data text;

alter table public.practice_sessions
  drop constraint if exists practice_sessions_image_chk;
alter table public.practice_sessions
  add constraint practice_sessions_image_chk
  check (image_data is null or (image_data like 'data:image/%' and char_length(image_data) <= 2000000));

select pg_notify('pgrst', 'reload schema');
