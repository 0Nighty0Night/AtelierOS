-- ATELIER OS — 0013 profile handle
-- Dodaje każdemu kontu stały, czytelny identyfikator ("handle"), po którym
-- można je znaleźć w zakładce Społeczność obok nazwy wyświetlanej.
--
-- Numeracja: 0013 (a nie 0012), bo 0012 w tym repo było już raz użyte i
-- kolidowało z poprzednią próbą.
--
-- ZAŁOŻENIA PROJEKTOWE
-- --------------------
-- • Handle jest wyprowadzony deterministycznie z `id` (UUID): to samo konto
--   zawsze dostaje tę samą wartość. Nie ma mutowalnego "username", który
--   trzeba by utrzymywać w spójności między zapisami.
-- • To kolumna GENERATED ... STORED, więc aplikacja fizycznie nie może do
--   niej zapisać. Eliminuje to klasę błędów "user zmienił sobie ID na cudze"
--   i gwarantuje, że wartość zawsze jest zgodna z wierszem.
-- • 16 znaków hex = 64 bity entropii. Równowaga urodzinowa daje pierwszą
--   realistyczną kolizję przy ~4 mld kont — wielokrotnie więcej, niż ta
--   aplikacja kiedykolwiek pomieści. Mimo to unikalny indeks poniżej
--   zamienia hipotetyczną kolizję w głośny błąd INSERT-a, a nie w dwa
--   konta aliasujące się po cichu.
-- • `md5` jest w PostgreSQL core (nie wymaga pgcrypto) i jest IMMUTABLE,
--   więc może być użyte w kolumnie generowanej.
--
-- Uruchom cały plik w Supabase → SQL Editor → Run.
-- Wymaga 0001_init (profiles). Bezpieczne do ponownego uruchomienia.

alter table public.profiles
  add column if not exists handle text
    generated always as (
      'user_' || substr(md5(id::text), 1, 16)
    ) stored;

-- `handle` pochodzi z niepustego `id` i z md5 (który dla nie-null inputu
-- zawsze zwraca nie-null), więc NOT NULL jest bezpieczny i dokumentuje
-- intencję.
alter table public.profiles alter column handle set not null;

-- Handle wyświetlamy lowercase i szukamy bez rozróżniania wielkości liter;
-- unikalny indeks funkcyjny dokładnie to odzwierciedla. Zwykły UNIQUE na
-- kolumnie pozwoliłby współistnieć `USER_abc` i `user_abc`.
create unique index if not exists profiles_handle_unique_idx
  on public.profiles (lower(handle));

select pg_notify('pgrst', 'reload schema');
