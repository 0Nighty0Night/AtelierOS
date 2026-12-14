-- Domyślny model Gemini wraca na 2.5 Flash (najrzadziej przeciążony).
-- Migracja 0005 przestawiła domyślny i wszystkich na 3.8 Flash, który często zwraca „niedostępny”.
alter table public.profiles alter column gemini_model set default 'gemini-2.5-flash';
update public.profiles set gemini_model = 'gemini-2.5-flash' where gemini_model = 'gemini-3.8-flash';
