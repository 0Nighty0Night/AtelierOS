## Backlog funkcji

Sekcja robocza: pomysły przyjęte do realizacji, **po jednym numerze na raz**. Gdy w rozmowie pojawi się sam numer (np. „robimy 12"), traktuj go jako polecenie wdrożenia dokładnie tego wpisu — z celem, modelem danych i ograniczeniami opisanymi niżej. Numeracja jest **stała**; nowe pomysły dopisuj na końcu, nie przenumerowuj.

### Jak realizujemy numer z backlogu

1. Przeczytaj wpis w całości — razem z `i18n`, `Dane` i `Art-direction`.
2. Jeśli wpis dotyka plików, których nie ma w czacie — **poproś o ich dodanie** (zasada read-only z góry dokumentu). Nie zgaduj zawartości.
3. Nowe stringi: najpierw `en.ts`, potem `pl.ts` (patrz sekcja `i18n`). Klucze zgrupuj prefiksem modułu (`practice.*`, `challenge.*`, …).
4. Nowe tabele w Supabase opisuj jako **propozycję schematu** w odpowiedzi (kolumny, typy, klucze, RLS) — nie zakładaj, że migracja już istnieje. Jeśli w repo jest katalog migracji, nowy plik dodaj zgodnie z konwencją.
5. Każdy wpis kończ testem `vitest` (logika/formatowanie) lub E2E, jeśli zmiana dotyka `layout.tsx` / `nav.tsx`.
6. UI rób z istniejących klas (`.card-atelier`, `.paper-section`, `.eyebrow`, `.hairline`, `<Ornament>`, `<SketchUnderline>`) — bez nowych, równoległych stylów „na skróty".
7. Jeśli w trakcie pracy wpis okaże się szerszy niż opis — **zatrzymaj się i zapytaj** o zakres, zamiast rozszerzać go po cichu.

### Skrót numerów

| # | Funkcja | Obszar |
|---|---------|--------|
| 5 | Dziennik praktyki | praktyka / dane |
| 8 | Backlog „do narysowania" | praktyka / dane |
| 9 | Wyzwania 30-dniowe | praktyka / dane / społeczność |
| 10 | Referencje / mood board | praktyka / dane |
| 11 | Obserwowanie artystów + feed | społeczność |
| 12 | Reakcje-pieczątki | społeczność / UI |
| 13 | Adnotacje na marginesie | społeczność / UI |
| 14 | Poproś o krytykę | społeczność / mentoring |
| 15 | Praca tygodnia / stół redakcyjny | społeczność / admin |
| 20 | Seria dni jako ciągła linia | grywalizacja / UI |
| 21 | Karta kolekcjonerska pracy | grywalizacja / eksport |
| 28 | Custom cursor: ołówek | smaczek / ustawienia |
| 32 | Motyw „auto" wg pory dnia | motywy / ustawienia |
| 34 | Eksport portfolio do PDF | eksport |
| 38 | Tagi i filtry galerii | dane / UI |
| 39 | Powiadomienia push (PWA) | PWA / społeczność |
| 40 | Tryb offline: szkicownik w cache | PWA / dane |
| 41 | Kadrowanie / obrót zdjęcia przed uploadem | upload / UI |

---

### 5. Dziennik praktyki

- **Cel:** użytkownik zapisuje sesje rysowania (data, czas, ćwiczone umiejętności, krótka notatka, nastrój) i widzi je jako kolejne „kartki z notesu" — lista z numeracją, filtrowana po miesiącu.
- **Ekran:** nowa trasa `/practice` (lub sekcja w profilu — zdecyduj po obejrzeniu obecnego profilu) + formularz „nowy wpis" w modalu.
- **Dane (propozycja):** `practice_sessions` — `id`, `user_id`, `date` (`date`), `minutes` (`int`), `skill_ids` (`text[]` — id zgodne z `skill.<id>`), `note` (`text`), `mood` (`smallint 1–5`), `created_at`. RLS: tylko właściciel (`user_id = auth.uid()`) na select/insert/update/delete.
- **i18n:** `practice.title`, `practice.empty`, `practice.new`, `practice.fields.date|minutes|skills|note|mood`, `practice.save`.
- **Art-direction:** lista jako `.paper-section`, wpisy na `.hairline`, miesiąc jako `.eyebrow`, duża liczba „minut w miesiącu" jako `.display-serif`. Pusty stan: `<Ornament>·</Ornament>` + `.drop-cap`.
- **Powiązania:** wpis może zasilać #20 (streak) i być tworzony automatycznie po zakończeniu #3 (timer), jeśli timer zostanie dodany.
- **Test:** czysta funkcja licząca „minuty w miesiącu" i grupowanie po miesiącu → `vitest`.

### 8. Backlog „do narysowania"

- **Cel:** osobista lista pomysłów na prace z ręcznym porządkowaniem (drag & drop) i odhaczaniem „zrobione".
- **Ekran:** panel w `/practice` lub osobna zakładka; pozycja listy ma numer, tytuł, opcjonalną notatkę i „pinezkę" (przypięte na górze).
- **Dane (propozycja):** `backlog_items` — `id`, `user_id`, `title`, `note`, `position` (`int`, sortowanie), `pinned` (`bool`), `done_at` (`timestamptz | null`), `created_at`. RLS jak w #5.
- **i18n:** `backlog.title`, `backlog.empty`, `backlog.add`, `backlog.pin`, `backlog.done`, `backlog.reorder`.
- **Art-direction:** pozycja jak fiszka na `.card-atelier` z lekkim `rotate(-0.4deg … 0.4deg)` (deterministycznie z `id`, nie losowo), „zrobione" przekreślone `.sketch-underline`.
- **Uwagi:** drag & drop zrób bez nowej biblioteki (HTML5 DnD + klawiatura jako fallback) albo zapytaj, czy można dodać zależność.
- **Test:** funkcja przeliczająca `position` po przeniesieniu → `vitest`.

### 9. Wyzwania 30-dniowe

- **Cel:** lista wyzwań (np. „30 dni linii"), widok wyzwania jako kalendarz-bloczek, odhaczanie dni, postęp procentowy i „ciągłość".
- **Ekran:** trasa `/challenges` + `/challenges/[id]`.
- **Dane (propozycja):** `challenges` (`id`, `slug`, `title_key`, `days` (`int`), `starts_at`, `description_key`, `active`), `challenge_progress` (`challenge_id`, `user_id`, `day` (`int`), `done_at`). Unikalność `(challenge_id, user_id, day)`.
- **i18n:** treść wyzwań trzymaj w kluczach (`challenge.<slug>.title`, `challenge.<slug>.description`) — zgodnie z regułą kluczy dynamicznych; UI: `challenge.title`, `challenge.join`, `challenge.progress`, `challenge.day`.
- **Art-direction:** kalendarz jako siatka bloczków na `.paper-section`, odhaczony dzień = „stempel" (mały obrót + `ring-2 ring-canvas` jak liczniki `SocialHub`). Dziś = kółko ołówkiem.
- **Uwagi:** bez powiadomień w tym numerze — push jest w #39.
- **Test:** funkcja `currentStreak(days)` i „czy dzień jest odhaczalny" (dziś lub wcześniej, okno startu) → `vitest`.

### 10. Referencje / mood board

- **Cel:** tablice inspiracji — użytkownik tworzy tablice i przypina zdjęcia (URL lub upload). Tablica ma nazwę, opis i licznik.
- **Ekran:** `/references` (lista tablic) + `/references/[id]`.
- **Dane (propozycja):** `reference_boards` (`id`, `user_id`, `title`, `description`, `created_at`), `reference_items` (`id`, `board_id`, `image_url`, `source_url`, `note`, `position`).
- **i18n:** `references.title`, `references.empty`, `references.new_board`, `references.add_item`, `references.source`.
- **Art-direction:** tablica jako „kartka na desce" — siatka z lekkimi obrotami; nagłówek tablicy `.display-serif`.
- **Uwagi:** upload zdjęć współdzieli pipeline z #41 — jeśli #41 nie jest jeszcze zrobione, użyj URL-i i zostaw TODO.
- **Test:** walidacja URL obrazka → `vitest`.

### 11. Obserwowanie artystów + feed

- **Cel:** przycisk „Obserwuj" na profilu artysty, licznik obserwujących, feed prac tylko z obserwowanych kont; `FriendsRail` zasilony realnymi danymi zamiast statyczną listą.
- **Ekran:** `/community` (feed) + przycisk na `/profile/[id]`.
- **Dane (propozycja):** `follows` (`follower_id`, `followee_id`, `created_at`, PK `(follower_id, followee_id)`, `check (follower_id <> followee_id)`). Feed = `works` where `user_id in (select followee_id from follows where follower_id = auth.uid())`.
- **i18n:** `follow.follow`, `follow.unfollow`, `follow.followers`, `follow.following`, `feed.title`, `feed.empty`.
- **Art-direction:** feed jako „stół redakcyjny" — karty w kolumnie, `.hairline` między wpisami; pusty feed z `<Ornament>` + CTA do Odkrywaj.
- **Uwagi:** nie zmieniaj układu `xl:px-64` w `nav.tsx` / `layout.tsx` przy dorabianiu `FriendsRail` — patrz „Wspólna oś strony".
- **Test:** E2E — obserwacja → praca pojawia się w feedzie → od obserwacja ją usuwa.

### 12. Reakcje-pieczątki

- **Cel:** zamiast lajków trzy „pieczątki": `✦` (zachwyt), `❦` (piękno), `✍` (inspiruje). Jedna reakcja danego typu na użytkownika i pracę; kliknięcie „odbija" pieczątkę animacją.
- **Ekran:** pasek reakcji na karcie pracy i na stronie pracy.
- **Dane (propozycja):** `work_reactions` — `work_id`, `user_id`, `kind` (`text check in ('spark','leaf','pen')`), `created_at`, PK `(work_id, user_id, kind)`. Liczniki agreguj widokiem lub `count()`.
- **i18n:** `reaction.spark`, `reaction.leaf`, `reaction.pen`, `reaction.added`, `reaction.removed`.
- **Art-direction:** glify serifowe, licznik `font-mono` (`tnum`), animacja „przybicia" = krótki `scale` + `rotate` + `ink-shadow`, respektuj `prefers-reduced-motion`.
- **Uwagi:** nie dodawaj emoji — tylko glify z rodziny serifa, spójne z `<Ornament>`. Dostępność: `aria-pressed` na przycisku.
- **Test:** optymistyczne dodanie/usunięcie z rollbackiem przy błędzie → `vitest` na reducerze.

### 13. Adnotacje na marginesie

- **Cel:** komentarze do pracy rysowane jako notatki z boku (przy krawędzi arkusza), opcjonalnie zakotwiczone do punktu na obrazie (`x`,`y` w %), z odpowiedziami w wątku.
- **Ekran:** strona pracy — lewa/prawa szpalta „margines".
- **Dane (propozycja):** `work_comments` — `id`, `work_id`, `user_id`, `parent_id` (odpowiedzi), `body`, `anchor_x` (`numeric | null`), `anchor_y` (`numeric | null`), `created_at`.
- **i18n:** `comment.title`, `comment.empty`, `comment.placeholder`, `comment.reply`, `comment.anchor_hint`.
- **Art-direction:** notatka jako odręczna fiszka (`font-serif`, `text-accent` na autorze, `.ink-shadow`), cienka kreska łącząca fiszkę z punktem (`stroke-dasharray` — „ołówkowa" linia).
- **Uwagi:** na 360 px marginesy zwijają się do zwykłej listy pod pracą (media query w komponencie, nie w `globals.css`).
- **Test:** walidacja `anchor_x/y` w 0–100 i normalizacja odpowiedzi w wątek → `vitest`.

### 14. Poproś o krytykę

- **Cel:** praca może zostać oznaczona „czekam na krytykę"; krytyk wystawia uwagi w czterech kryteriach: kompozycja, anatomia, walor, linia — ocena + komentarz per kryterium.
- **Ekran:** przełącznik na pracy (właściciel), panel krytyki dla mentorów/adminów.
- **Dane (propozycja):** `work_id` + `critique_requests` (`work_id`, `requested_by`, `status` (`open|closed`), `created_at`), `critiques` (`id`, `work_id`, `author_id`, `composition`, `anatomy`, `value`, `line` (małe `int` 1–5 lub `null`), `body`, `created_at`).
- **i18n:** `critique.request`, `critique.pending`, `critique.closed`, `critique.criterion.composition|anatomy|value|line`, `critique.submit`, `critique.empty`.
- **Art-direction:** rubryka jak tabela recenzencka — `.hairline` między kryteriami, oceny jako rzymskie cyfry (`font-serif`).
- **Uwagi:** kto może krytykować (mentor? każdy?) — ustal przed startem; domyślnie mentor + admin (`isAdmin` z `SessionContextValue`).
- **Test:** uprawnienia (właściciel nie ocenia własnej pracy) → `vitest`.

### 15. Praca tygodnia / stół redakcyjny

- **Cel:** admin wybiera „pracę tygodnia"; wyróżnienie widoczne na stronie głównej i w archiwum wyróżnień.
- **Ekran:** panel admina + sekcja na home + `/weekly` (archiwum).
- **Dane (propozycja):** `weekly_picks` — `week` (`date`, poniedziałek), `work_id`, `note`, `picked_by`, `created_at`, unikalność `(week, work_id)`.
- **i18n:** `weekly.title`, `weekly.empty`, `weekly.pick`, `weekly.archive`, `weekly.note`.
- **Art-direction:** wyróżnienie jako „naklejka redakcyjna" na `.paper-section`, `<SeasonStamp>` pod spodem; archiwum jako lista numerowana (`.eyebrow`).
- **Uwagi:** dostęp tylko `isAdmin`; na 360 px sekcja nie może wypchnąć headera — sprawdź budżet szerokości z góry dokumentu.
- **Test:** E2E — admin wybiera pracę → pojawia się na home → archiwum zawiera wpis.

### 20. Seria dni jako ciągła linia

- **Cel:** streak rysowania jako **jedna rysowana linia** — każdy kolejny dzień dorysowuje segment; przerwa zostawia „urwany szkic".
- **Ekran:** widget na profilu i w `/practice`.
- **Dane:** wyliczane z `practice_sessions` (#5) lub `challenge_progress` (#9) — **nie** twórz osobnej tabeli.
- **i18n:** `streak.title`, `streak.days`, `streak.broken`, `streak.best`.
- **Art-direction:** SVG `<path>` z `stroke-dasharray` i animacją `stroke-dashoffset` przy wejściu; `stroke-linecap: round`; respektuj `prefers-reduced-motion` (bez animacji, linia od razu pełna). Kolor: `currentColor` (dziedziczy z parentu, jak `<SketchUnderline>`).
- **Uwagi:** logika „co się liczy jako dzień" musi być jedną funkcją współdzieloną z #5 — nie duplikuj jej w komponencie.
- **Test:** `streakFromDates(dates: string[]): { current, best }` z przerwami i duplikatami → `vitest`.

### 21. Karta kolekcjonerska pracy

- **Cel:** auto-generowana karta pracy (autor, tytuł, numer, rok, stopka redakcyjna) do pobrania jako PNG — do wrzucenia na social media.
- **Ekran:** przycisk „Pobierz kartę" na stronie pracy.
- **Dane:** bez nowych tabel; dane bierz z pracy + autora.
- **i18n:** `card.title`, `card.download`, `card.generated`.
- **Art-direction:** format pionowy 4:5, tło papieru (`#fbf8f1`), `.display-serif` na tytule, `<Ornament>` jako separator, numer pracy `font-mono`; reużyj wizualnie `.card-atelier`.
- **Uwagi:** renderuj po stronie klienta (canvas) — omijasz zależności serwerowe; fonty załaduj przez `document.fonts.ready` przed rysowaniem, żeby nie wyszedł fallback.
- **Test:** czysta funkcja układająca metadane karty (np. numeracja `01 · 1.1 · ROK`) → `vitest`.

### 28. Custom cursor: ołówek

- **Cel:** kursor w kształcie ołówka, **domyślnie wyłączony**, z przełącznikiem w Ustawieniach.
- **Ekran:** `/settings` (sekcja „Wygląd") + globalna nakładka kursora.
- **Dane:** preferencja lokalna (`localStorage`) — nie tabela.
- **i18n:** `settings.cursor_pencil`, `settings.cursor_pencil_hint`.
- **Art-direction:** kursor = SVG ołówka lekko obrócony; nad przyciskami wariant „tępy" (bez rysowania).
- **Uwagi:** wyłącz na `pointer: coarse` (dotyk) i przy `prefers-reduced-motion` nie animuj. Nie chowaj kursora systemowego bez fallbacku — użytkownik musi widzieć, gdzie klika (a11y).
- **Test:** guard funkcji (czy włączać kursor) → `vitest`.

### 32. Motyw „auto" wg pory dnia

- **Cel:** trzeci tryb motywu obok jasny/ciemny — rano motyw papierowy, wieczorem kreślarnia; zmiana bez przeładowania.
- **Ekran:** `/settings` (przełącznik motywu) + `themeScript` w `layout.tsx`.
- **Dane:** preferencja lokalna; `THEME_TOKENS` w `themes.ts` (nowy wpis, zasady palety z góry dokumentu — **bez** pary granat + fiolet).
- **i18n:** `theme.auto`, `theme.auto.description`, `theme.auto.day`, `theme.auto.night`.
- **Art-direction:** nowy motyw nocny to „nocna deska kreślarska" — granatowa kreślarnia z sepją jako akcentem (nie fioletem).
- **Uwagi:** `themeScript` musi działać przed pierwszym peintem, żeby nie było mignięcia; zmiana granicy dzień/noc = jedna funkcja.
- **Test:** `resolveTheme('auto', hour)` → `vitest` (granice 6:00 i 20:00).

### 34. Eksport portfolio do PDF

- **Cel:** katalog wystawy — okładka, numerowane prace, podpisy, stopka redakcyjna; pobierany jako PDF.
- **Ekran:** `/profile/[id]` → „Eksportuj katalog".
- **Dane:** bez nowych tabel; opcje eksportu (zakres, tytuł okładki) przekazywane w parametrach.
- **i18n:** `export.title`, `export.cover`, `export.generate`, `export.include_notes`, `export.ready`.
- **Art-direction:** okładka `.display-serif` na `.paper-section`, numeracja stron `font-mono` (`tnum`), stopka jak `<SeasonStamp>` (`01 · 1.1 · ROK`). Układ A4 pion.
- **Uwagi:** jeśli wybierzesz `pdf-lib`, to nowa zależność — **zapytaj** przed dodaniem. Alternatywa bez zależności: `window.print()` na dedykowanej trasie `/print/portfolio` z arkuszem `@media print`.
- **Test:** funkcja paginacji (prace na stronę) → `vitest`.

### 38. Tagi i filtry galerii

- **Cel:** filtrowanie galerii po typie pracy (`WorkType`), medium (`media[]`) i temacie (`subjects[]`) + pole szukania tekstu.
- **Ekran:** `/gallery` (pasek filtrów) — bez nowych tras.
- **Dane:** dane już są w `works` (`WorkType`, `media`, `subjects`); ewentualnie indeksy w Supabase pod filtry.
- **i18n:** `filter.type`, `filter.medium`, `filter.subject`, `filter.clear`, `filter.results`.
- **Art-direction:** filtry jako „spis rzeczy" — `.eyebrow` + chipy na `.hairline`, aktywny chip podkreślony `.sketch-underline`.
- **Uwagi:** stan filtrów w URL (`searchParams`) — żeby dało się udostępnić link; nie trzymaj go tylko w `useState`.
- **Test:** funkcja budująca `searchParams` i filtrów → `vitest` (round-trip: stan → URL → stan).

### 39. Powiadomienia push (PWA)

- **Cel:** powiadomienia o komentarzu, reakcji, nowym wyzwaniu i wygranej „pracy tygodnia".
- **Ekran:** zgoda w `/settings` + obsługa w service workerze.
- **Dane (propozycja):** `push_subscriptions` — `id`, `user_id`, `endpoint`, `p256dh`, `auth`, `created_at`; unikalność `endpoint`.
- **i18n:** `push.enable`, `push.enabled`, `push.denied`, `push.hint`, `push.event.comment|reaction|challenge|weekly`.
- **Art-direction:** toast/pozwolenie jako „kartka zawiadomienia", nie systemowy banner w środku UI.
- **Uwagi:** iOS wymaga instalacji PWA — pokaż to wprost w copy. Wysyłka wymaga kluczy VAPID — **dopisz je do sekcji env** i zapytaj o wartości, zanim ruszysz z kodem.
- **Test:** E2E — blokada przy odmowie zgody; unit — walidacja subskrypcji → `vitest`.

### 40. Tryb offline: szkicownik w cache

- **Cel:** szkicownik (i drafty) dostępne bez sieci; baner „offline" i automatyczna synchronizacja po powrocie.
- **Ekran:** service worker + baner w `layout.tsx` (nie przesuwający treści — `position: fixed` nad dolnym navem).
- **Dane:** cache-first dla listy szkicowników; mutacje offline w kolejce (`localStorage`/IndexedDB) do wysłania po powrocie.
- **i18n:** `offline.banner`, `offline.pending`, `offline.synced`, `offline.retry`.
- **Art-direction:** baner jako cienka „zakładka" z `.ink-shadow`, `font-mono` uppercase, bez jaskrawych kolorów.
- **Uwagi:** nie cache'uj stron z danymi prywatnymi w całości — whitelist tras. Sprawdź, czy `next-pwa` już jest w projekcie; jeśli nie, zapytaj przed dodaniem zależności.
- **Test:** E2E — odcięcie sieci (Playwright `context.setOffline(true)`) → baner widoczny → powrót → kolejka wysłana.

### 41. Kadrowanie / obrót zdjęcia przed uploadem

- **Cel:** przed wysłaniem pracy użytkownik obraca (90°), kadruje (1:1, 4:5, swobodnie) i kompresuje zdjęcie.
- **Ekran:** krok „przygotuj zdjęcie" w formularzu dodawania pracy.
- **Dane:** bez nowych tabel; walidacja rozmiaru i formatu po stronie klienta przed `upload()` do Supabase Storage.
- **i18n:** `crop.rotate`, `crop.aspect`, `crop.free`, `crop.apply`, `crop.size_too_large`, `crop.unsupported`.
- **Art-direction:** edytor na `.paper-section`, ramka kadru jako ołówkowa kreska, uchwyty małe i „szkicowe" (`border-radius: 0`).
- **Uwagi:** bez zależności zewnętrznych — użyj `<canvas>` + `drawImage` i `toBlob({ quality })`; respektuj `EXIF orientation` (przeglądarki zwykle robią to same, ale sprawdź na iOS).
- **Test:** czysta funkcja przeliczająca prostokąt kadru dla danego aspect ratio → `vitest`.
