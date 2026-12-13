# Atelier OS — plan modułu Społeczność

> **Uwaga o tym pliku.** Oryginalna treść dokumentu (plan Społeczność v1.1,
> sektory 1–8) nie dotarła w komplecie do czatu — plik był pusty przy dodaniu.
> Część I (sektory 1–8) jest **rekonstrukcją z migawki stanu projektu
> w `CLAUDE.md`** (commity `2d3d25c` i `3cede74`). Jeśli w repo istnieje
> nieuszkodzona kopia, **ona jest źródłem prawdy** — ten dokument to jej
> rekonstrukcja i rozszerzenie.
>
> **Część II (sektory 9–19) jest nowa** — to plan rozdzielenia produktu na
> dwa warianty: **Atelier OS Mentor** i **Atelier OS Community**.
>
> Status całości: **plan / do zatwierdzenia**. Nic z Części II nie jest
> zaimplementowane.

---

# Część I — Społeczność v1.1 (rekonstrukcja + stan faktyczny)

## Sektor 1 — Wizja

Społeczność to miejsce, w którym prace wychodzą z prywatnej galerii i stają się
rozmową. Zasady, które od początku trzymają ten moduł w ryzach:

- **Żadnych leaderboardów.** Paski umiejętności widzi autor, nie widownia.
- **Ocena pracy ≠ ocena człowieka.** Mentor ocenia pracę; ludzie oceniają pracę.
- **Rytm redakcyjny.** Feed ma nagłówek, wyróżnienia i puste stany — nie jest
  nieskończoną taśmą.
- **Papier i atrament.** Ten sam system wizualny co reszta aplikacji
  (`.hairline`, `.eyebrow`, `.card-atelier`, `<Ornament>`).

## Sektor 2 — Architektura

Moduł jest „cienki" po stronie klienta i „gruby" w bazie + API. Tabele
uczestniczące (stan po `0025`):

| Tabela | Rola |
|---|---|
| `profiles` | tożsamość, `skills`, `streak_*`, `banned_at`, `is_admin` |
| `posts` | prace w feedzie (`image_url`, `caption`, `mentor_score`, `mentor_review`) |
| `post_likes` | serduszka |
| `post_comments` | komentarze (paginacja do zrobienia — PR-S6) |
| `gallery_items` | biblioteka zdjęć autora |
| `follows` | obserwowanie (backlog #11) |
| `friendships` | zaproszenia / znajomości |
| `messages` | DM-y 1:1 |
| `chat_group_messages` | grupy (do 12 osób) |
| `thoughts` | myśli 24 h |
| `reports` | zgłoszenia treści (PR-S2) |

## Sektor 3 — Model danych (reguły)

- `posts.author_id` → `profiles.id`, `on delete cascade`.
- `posts.mentor_score` — JSON z 6 ocenami; `null` gdy pracy nie ocenił mentor.
- `gallery_items` zasila `posts` (jeden `image_url` może być w obu).
- `follows` — unikalne `(follower_id, following_id)`, zakaz self-follow w API
  i triggerze.
- Wszystkie tabele społecznościowe mają trigger `enforce_not_banned`
  (`before insert or update` na `posts` / `post_comments`, `before insert`
  na `follows`, `thoughts`, `messages`, `gallery_items`,
  `chat_group_messages`).

## Sektor 4 — Komponenty

| Plik | Odpowiedzialność |
|---|---|
| `src/components/post-card.tsx` | karta pracy: zdjęcie, `ScoreBars`, menu ⋯, komentarze |
| `src/components/score-bars.tsx` | wspólna pętla 6 pasków (`PostCard` + `ReviewCard`, PR-V2) |
| `src/lib/score-color.ts` | interpolacja `color-mix` `--c-accent` ↔ `--c-primary` (PR-V2) |
| `src/components/friends-rail.tsx` | prawy panel `fixed` ~16rem |
| `src/components/social-hub.tsx` | powiadomienia + wiadomości w headerze |
| `src/app/community/page.tsx` | feed, sortowanie `new/hot/random/following`, wyszukiwarka |
| `src/app/p/[id]/page.tsx` | pojedynczy post + komentarze |
| `src/app/u/[id]/page.tsx` | publiczny profil artysty |
| `src/app/admin/page.tsx` | moderacja, zgłoszenia, treści redakcyjne, „Wybrane" |

## Sektor 5 — i18n

- Źródło prawdy: `src/lib/i18n/dictionaries/en.ts` → typ `Dictionary` →
  `pl.ts` musi mieć **dokładnie** ten sam zestaw kluczy.
- Namespace modułu: `community.*`, `postCard.*`, `social.*`, `follow.*`,
  `feed.*`, `publicProfile.*`, `thoughts.*`, `friendsRail.*`.
- Etykiety umiejętności wyłącznie przez `skillLabelKey()` — polskie etykiety
  z bazy/AI nie mogą wyciec na interfejs EN.
- Klucze dynamiczne (`rank.<id>.*`, `theme.<id>.*`, `skill.<id>`) budowane
  z identyfikatora runtime.

## Sektor 6 — Stany brzegowe

| Sytuacja | Zachowanie |
|---|---|
| brak postów | `CommunityEmptyState` / pusty stan z `<Ornament>` |
| brak opinii mentora | etykieta `postCard.noMentorReview`, paski ukryte |
| baza bez migracji | `community.dbErrorLabel` + instrukcja SQL |
| ban w trakcie sesji | API zwraca `403`, UI chowa akcje |
| 200+ komentarzy | `.limit(200)` bez kursora — **dług** (PR-S6) |
| wejście na `/community` | flash skeletona — **dług** rozwiązany w PR-V3 (`PostCardsSkeleton`) |

## Sektor 7 — Bezpieczeństwo

Stan po Wavie 0: **0 luk ban-bypass**.

- **API** — `bannedResponseIfBanned()` **przed** rate-limitem w:
  `/api/posts/[id]/like`, `/api/posts/[id]/comments`, `/api/friends`,
  `POST /api/messages`.
- **DB** — `enforce_not_banned` na `posts`, `post_comments`, `messages`,
  `thoughts`, `gallery_items`, `chat_group_messages`, `follows`.
- **RLS** — `follows` INSERT wymaga `is_current_user_banned() = false`;
  `reports` widoczne dla reportera i admina.
- **Pozostałe luki warstwy API**: `post_likes` i `friendships` chronione
  tylko w API (trigger w bazie — do rozważenia).
- **Brak rate-limitów**: `POST /api/posts` (PR-S3), `POST /api/gallery`
  (PR-S4) — limity zdefiniowane, ale nieużywane, bo inserty idą wprost
  z klienta.

## Sektor 8 — Roadmapa v1.1 (stan faktyczny)

Migawka mówi o „13 PR-ach w 5 falach + release". Po faktycznych merge'ach
roadmapa urosła — poniżej spis realny, nie deklarowany.

### Wave 0 — bezpieczeństwo (blokuje produkcję) — ✅ zmergowane

| PR | Zakres | Stan |
|---|---|---|
| PR-S1 | `ban-check` w `like` i `friends` | ✅ |
| PR-S2 | zgłoszenia: `0024_reports.sql`, 3 endpointy, menu „Zgłoś" w `PostCard`, sekcja w `/admin`, 13 kluczy i18n | ✅ |
| PR-S5 | `0025_follows_ban.sql` (trigger + RLS na `follows`, trigger `posts`/`post_comments` także na `UPDATE`) | ✅ |
| PR-S7 | `ban-check` w `POST /api/messages` | ✅ |

### Wave 1 — domknięcie bezpieczeństwa — ⏳ do zrobienia

| PR | Zakres |
|---|---|
| PR-S3 | `POST /api/posts`: rate-limit `posts` 20/h + walidacja długości `caption`; `createPost` zamiast direct insertu z klienta |
| PR-S4 | `POST /api/gallery`: rate-limit `gallery` 30/h + ochrona storage/quota |
| PR-S6 | (opcjonalnie, niski priorytet) paginacja komentarzy kursorem |

### Wave 2 — wizualne — częściowo

| PR | Zakres | Stan |
|---|---|---|
| PR-V1 | `shadow-2xl` → `.ink-shadow` / `.ink-shadow-lg` (dropdown wyszukiwarki w `community/page.tsx`, menu w `post-card.tsx`), `border-t border-line/60` → `.hairline` w komentarzach | ⏳ |
| PR-V2 | `score-color.ts`, `score-bars.tsx`, fix i18n w `PostCard` (`skillKeyFromLabel`), `disabled:opacity-50` → `40` | ✅ |
| PR-V3 | `PostCardsSkeleton` do `src/components/post-cards-skeleton.tsx`, użycie w `PageSkeleton variant="feed"` i `community/page.tsx` | ✅ (plik istnieje) |

### Wave 3 — deduplikacja

| PR | Zakres |
|---|---|
| PR-R1 | `src/lib/clipboard.ts` — `copyTextToClipboard` + `fallbackCopy` z `post-card.tsx`; użycie też w `community/page.tsx` (`copyHandle`) i `u/[id]/page.tsx` (`copyLink`) |
| PR-R2 | `src/components/atoms/avatar.tsx` — 5 miejsc (`PostCard` ×2, wyszukiwarka, `friends-rail.tsx`, `social-hub.tsx`); `ProfileIdentity` i `GroupAvatar` zostają osobne |

### Wave 4 — polish

| PR | Zakres |
|---|---|
| PR-D1 | `variant="studio"` w `PageSkeleton` dla `/u/[id]` |
| PR-D2 | `postCard.commentError` (klucz + obsługa `submitComment`), spinner w `/p/[id]` |

### Wave 5 — opcjonalne

| PR | Zakres |
|---|---|
| PR-O1 | curated: migracja (`posts.curated_at`, `posts.curated_by` + indeks częściowy), sekcja „Wybrane" nad feedem, klucz `feed.curated`, akcja „Podbij" w `/admin` |
| PR-O2 | `src/components/community/empty-state.tsx` (`CommunityEmptyState`) w 2 miejscach |
| PR-O3 | `StatBar` bez `box-shadow` (glow = sygnatura generatorów UI) |

### PR-REL — release v1.1

- `VERSION` w `nav.tsx` **i** `season-stamp.tsx` z `1.3` na `1.4` — w tej samej zmianie.
- `package.json` `version` z `0.1.0` na `0.2.0`.

### Stan migracji

- Zaaplikowane: `…` → `0022` (follows), `0024_reports.sql`, `0025_follows_ban.sql`.
- **Następny wolny numer: `0026`.**
- Uwaga historyczna: PR-O1 ma w planie `0023_curated.sql` — numer wolny
  w numeracji, ale nieużywany, więc przy implementacji trzeba go podnieść
  (`0026`/`0027`), żeby nie kolidował z rzeczywistą kolejnością.

### Kryteria „gotowe do produkcji" v1.1

1. Wave 0 ✅
2. Wave 1 ⏳ (PR-S3, PR-S4)
3. Wave 2 ⏳ (PR-V1)
4. `VERSION = '1.4'` w obu plikach
5. `package.json` `version` = `0.2.0`

---

# Część II — rozdzielenie na „Mentor" i „Community" (NOWE)

## Sektor 9 — Cel

Atelier OS ma dziś jedną twarz: „aplikację z mentorem AI". Ta twarz odstrasza
część odbiorców, którzy nie chcą mieć nic wspólnego z AI, a mimo to szukają
miejsca do pokazywania pracy i dostawania uczciwej, **ludzkiej** informacji
zwrotnej.

Cel: dwa równoległe doświadczenia w obrębie tej samej bazy kodu i domeny:

- **Atelier OS Mentor** — to, co mamy dziś: mentor AI, ustawienia API, oceny AI.
- **Atelier OS Community** — bez mentora AI, bez ustawień API, wyłącznie
  ludzka ocena rówieśnicza i ludzka kuracja.

Wariant wybierany przy zakładaniu konta. Konto ma jeden wariant główny;
tryb „oba naraz" → poza zakresem v2.0.

## Sektor 10 — Zasady naczelne

1. **Zero AI w Community.** Żaden widok nie woła endpointów mentora ani nie
   pokazuje tekstów „mentor ci podpowiada". Także istniejące moduły muszą być
   ukryte albo przemianowane, by nie sugerowały AI.
2. **Zero ustawień API w Community.** Sekcja API/menedżera modeli w `/settings`
   **nie istnieje w drzewie Reacta** (nie: ukryta CSS-em).
3. **Wspólna baza, wspólna tożsamość.** Ten sam `profiles.id`, avatar, handle.
   Wariant to flaga na profilu, nie osobne konto.
4. **Ta sama dyscyplina wizualna.** „Papier i atrament", atomy redakcyjne
   (`<Ornament>`, `<SketchUnderline>`, `<SeasonStamp>`), palety motywów,
   safe-area — identyczne w obu wariantach.
5. **Nowe stringi najpierw w `en.ts`, potem w `pl.ts`.** Klucze dynamiczne
   przez helpery z `src/lib/i18n/index.ts`.

## Sektor 11 — Wariant konta (workspace mode)

### 11.1. Model

`profiles.workspace_mode` — enum `'mentor' | 'community'`, **domyślnie NULL**.

**Ważne:** backfill dla istniejących kont ustawia `'mentor'` (nie mogą się
zaskoczyć), ale nowe konta startują z `NULL`, żeby `AuthGate` wiedział, że
trzeba pokazać ekran wyboru. Bez tego nie ma jak odróżnić „jeszcze nie wybrał"
od „wybrał mentor".

### 11.2. Onboarding (nowy krok)

Po potwierdzeniu e-maila i akceptacji regulaminu: ekran „Wybierz swoje atelier"
z dwiema kartami.

- **Mentor** — „Mentor AI prowadzi cię przez ćwiczenia, ocenia prace
  w 6 wymiarach i podpowiada następny krok."
- **Community** — „Ludzie oceniają twoje prace w 6 wymiarach. Bez AI.
  Kręgi tematyczne, cotygodniowe wyzwania społeczności."

Wybór jednorazowy na tym etapie. Zmiana: `/settings` → jawne potwierdzenie
„Zmień atelier" z ostrzeżeniem (dane drugiego wariantu zostają zarchiwizowane,
nie usunięte). **v2.0:** przycisk prowadzi do kontaktu z supportem.
**v2.1:** self-service.

Reguła: nowy ekran `ChooseAtelier` jest „młodszym bratem"
`DrawingProfileOnboarding` — dwie karty zamiast N kroków, ten sam wzorzec
kart wyboru (`aria-pressed`, disabled `saving`), ten sam układ przycisków.

### 11.3. Routing

**Uwaga — stan po commit `d058e30`:** implementacja middleware została
usunięta i zastąpiona notatką. `src/lib/supabase/middleware.ts` zawiera dziś
tylko jedno zdanie:

> *(Fragment utracony przy commicie `fc9e07e` — zepsuty heredoc rozbił plan na pliki; treść między tym miejscem a kolejnym akapitem nie przetrwała. Odtworzone w Sektorze 21.)*

Ochrona tras dziś żyje wyłącznie w `AuthGate` (klient). To zmienia plan
routingu: **nie można polegać na middleware** przy wyborze route groups.
Propozycja (do zatwierdzenia w PR-W3):

1. **Faza 1 (PR-W3 minimalny)** — `AuthGate` czyta `workspace_mode`
   z `SessionProvider`; jeśli `NULL` → `router.replace('/onboarding/atelier')`.
   Redirect między wariantami robi też `AuthGate` (klient, brak SSR-redirectu).
2. **Faza 2 (opcjonalnie, osobny PR)** — przywrócić middleware
   z odczytem `workspace_mode` **z cookie** (`atelier-os:workspace-mode`,
   ustawiane przy wyborze i przy loginie). To daje fast-path bez zapytań
   do bazy; bez cookie middleware musiałby robić `select` na każdym requeście.

Route groups (`(mentor)/`, `(community)/`) **nie są wymagane w v2.0**.
Wystarczy rozgałęzienie w komponentach (`Nav`, `StudioRail`, `AuthGate`)
i redirect w `/community/page.tsx` dla wariantu Mentor.

## Sektor 12 — Nawigacja

### 12.1. Górny pasek (`src/components/nav.tsx`)

Bez zmian szerokościowych. Logo dostaje sufiks wariantu tylko od `lg`:

- Mentor: `Atelier (1.xv) OS`
- Community: `Atelier (1.xv) OS · COM` (`font-mono`, ten sam tracking)

`StatusBadge` w trybie Community nie pokazuje statusu mentora — pokazuje stan
wspólnoty („OTWARTA KRYTYKA" / „ZAMKNIĘTA") z tego samego wzorca wizualnego
(kropka + mono + kreska pod spodem).

### 12.2. Nawigacja modułów (`src/components/studio-rail.tsx`)

**Uwaga:** dolny `<nav>` został usunięty — nawigacja żyje w `StudioRail`.
Tablica `MODULES` ma pozycje `01, 02, 03, 04, 05, 06, 08, 09, 10` (moduł `07`
= admin renderuje się osobno jako `★`).

**Plan:** zamiast dwóch tablic `MODULES_MENTOR` / `MODULES_COMMUNITY`,
dodać pole `visibleIn: readonly ('mentor' | 'community')[]` do elementów
istniejącej tablicy. Mniej duplikacji, jedno miejsce do zmiany.

Mapowanie pozycji:

| Moduł | Mentor | Community |
|---|---|---|
| 01 `/stats` | ✅ | ❌ (własne /community-stats, patrz PR-W9) |
| 02 `/community` | ✅ | ✅ |
| 03 `/chat` (mentor) | ✅ | ❌ (przemianowany na `/critique`) |
| 04 `/gallery` | ✅ | ✅ |
| 05 `/profile` | ✅ | ✅ |
| 06 `/settings` | ✅ | ✅ (bez sekcji API) |
| 08 `/practice` | ✅ | ✅ |
| 09 `/challenges` | ✅ | ✅ (wspólne wyzwania) |
| 10 `/references` | ✅ | ✅ |
| ★ `/admin` | ✅ (admini) | ✅ (admini) |
| — `/critique` | ❌ | ✅ (nowe, tylko Community) |

## Sektor 13 — Ustawienia (`/settings`)

- **Mentor** (jak dziś): konto, profil, wygląd, motyw, **API / mentor**,
  prywatność.
- **Community**: konto, profil publiczny, wygląd, motyw, **preferowane
  medium**, **dostępność do krytyki**, prywatność.

Sekcja „API / mentor" w Community fizycznie nie istnieje w drzewie.
Endpointy `/api/mentor/*` i `/api/profile/gemini-key` w trybie Community
zwracają `403`.

**Uwaga techniczna — `profile-client.ts`:** łańcuch fallbacków
`full → admin → drawing → artistic → legacy`. Dokładanie `workspace_mode` do
`PROFILE_SELECT_BASE` złamie starsze bazy. Rozwiązanie: `workspace_mode`
w tierze `full`; przy fallbacku do `admin` — domyślna wartość `'mentor'`
w JS. Bezpieczne, ale trzeba to jawnie zapisać w kodzie.

## Sektor 14 — Oceny rówieśnicze w Community

### 14.1. Rubryka 6 wymiarów

Ocena pracy = 6 liczb (skala **do zatwierdzenia**: 1–10 albo 1–5).

**Stan faktu:** `SkillKey` w `src/lib/types.ts` ma już 6 wartości:
`anatomy`, `pose`, `line`, `color`, `light`, `detail` — z etykietami
`skill.*` w obu słownikach. **Nie tworzymy nowej rubryki** — używamy tych
samych 6 wymiarów co mentor, żeby:

- (a) `ScoreBars` działał bez modyfikacji,
- (b) `skillLabelKey()` zadziałał bez nowego namespace,
- (c) użytkownik, który przeskoczył z Mentora do Community, zobaczył
  te same paski w swoich pracach.

Jeśli art-direction tego nie akceptuje — zostawiamy to jako pytanie 2
w Sektorze 19, ale domyślna rekomendacja to **wspólna rubryka**.

### 14.2. Model danych

**Uwaga — decyzja o obrazie:** `gallery_items` trzyma zdjęcia jako base64
`data_url` w kolumnie (patrz `gallery-picker.tsx` — `GallerySelection.dataUrl`).
`posts` też trzyma `image_data` jako base64. Nowa tabela `community_works`
ma dwie opcje:

- **A** — `image_data text`, spójna z resztą (prostsze, ale duże wiersze).
- **B** — FK `gallery_item_id` → `gallery_items.id` (bez duplikacji obrazów).

**Rekomendacja: B** — użytkownik wybiera zdjęcie z galerii tak jak dziś
w `/community/new`. `community_works` to „udostępnienie z galerii", a nie
osobny byt. Wtedy wybór zdjęcia idzie przez `<GalleryPicker>` bez zmian.

`community_works`:

> *(Fragment utracony przy commicie `fc9e07e` — zepsuty heredoc rozbił plan na pliki; treść między tym miejscem a kolejnym akapitem nie przetrwała. Odtworzone w Sektorze 21.)*

`community_ratings` — 6 ocen 1–10 w tej samej skali co mentor:

> *(Fragment utracony przy commicie `fc9e07e` — zepsuty heredoc rozbił plan na pliki; treść między tym miejscem a kolejnym akapitem nie przetrwała. Odtworzone w Sektorze 21.)*

`community_work_aggregates` — widok lub tabela utrzymywana triggerem:

> *(Fragment utracony przy commicie `fc9e07e` — zepsuty heredoc rozbił plan na pliki; treść między tym miejscem a kolejnym akapitem nie przetrwała. Odtworzone w Sektorze 21.)*

### 14.3. Limit 25 oceniających

Twardy cap: **pierwsze 25 unikalnych `rater_id`** może ocenić daną pracę.
Egzekwowane na trzech poziomach — nie da się obejść z klienta:

1. **API** — `POST /api/community/works/[id]/rate`:
   `bannedResponseIfBanned()` **przed** rate-limit, potem rate-limit
   `community_rate` 25/h, walidacja zakresów, `rater_id != work.author_id`,
   `work.status = 'open'` i `rater_count < 25` w transakcji
   `SELECT … FOR UPDATE`.
2. **Trigger DB** `enforce_rating_cap` (BEFORE INSERT na `community_ratings`):
   `IF (SELECT count(*) FROM community_ratings WHERE work_id = NEW.work_id) >= 25
   THEN RAISE EXCEPTION 'work_closed'; END IF;`
3. **RLS** — INSERT dozwolony tylko gdy autor pracy ≠ `rater_id`, użytkownik
   niezbanowany, praca `status = 'open'`.

Po 25. ocenie trigger ustawia `status = 'closed'`, ale praca **zostaje
widoczna** ze średnimi. „Zamknięta" ≠ „usunięta".

### 14.4. Uśrednianie

- **Praca** → średnia po ocenach, per wymiar i łącznie (`total_avg`).
- **Autor** → średnia z `total_avg` jego prac. Do 10 prac: prosta. Powyżej 10:
  ważona `rater_count`, żeby praca z 25 ocenami ważyła więcej niż z 3.
  Reguła trzymana w widoku SQL, nie w JS.
- **Medium** → średnie `total_avg` prac danego medium.
- **Tydzień** → średnie z prac z ostatnich 7 dni („Wybrane tygodnia",
  sortowanie po `total_avg` malejąco, tiebreak `rater_count`).

Wszystko liczone **po stronie bazy** — inaczej `ScoreBars` pokaże różne
liczby w różnych widokach.

### 14.5. Wyświetlanie

- `ScoreBars` (`src/components/score-bars.tsx`, po PR-V2) — reużywamy
  bez zmian; inne źródło danych (`avg_*` z agregatów zamiast ocen mentora).
  Kontrakt wejścia `ScoreBarEntry = { key?: SkillKey; label: string;
  value: number }` już przyjmuje `key`, więc agregaty mogą przekazać `key`
  wprost.
- `CommunityWorkCard`: 6 pasków + `total_avg` jako „wielka liczba" serifem
  (`.display-serif`).
- Profil autora: uśrednienie jego prac — te same paski.
- `/stats` wariantu Community: średnie per medium i per tydzień.

## Sektor 15 — Dodatkowe pomysły (poza zakresem minimalnym)

1. **Studio Journal** — publiczny dziennik procesu (3–6 zdjęć + notatka).
   Pod pracą link „Zobacz, jak powstało".
2. **Wątki krytyki** — pod pracą dwie kolumny: „mocne strony"
   i „do przemyślenia". Struktura zamiast „ładne!".
3. **Kręgi (guilds)** — pokoje tematyczne (akwarela, analog, rzeźba,
   digital). Zapis jednym kliknięciem; feed kręgu = podzbiór feedu.
4. **Cotygodniowe wyzwanie** — temat w poniedziałek, zgłoszenia do piątku,
   w weekend głosowanie „top 3" przez członków (bez AI).
5. **Kurator tygodnia** — rotacyjnie wybierany członek społeczności nominuje
   5 prac.
6. **Portfolio do PDF** — eksport publicznego portfolio (wybrane prace +
   średnie).
7. **Kalendarz wystaw** — użytkownicy zgłaszają własne wystawy stacjonarne.
8. **Tryb „bez punktów"** — autor oznacza pracę jako „tylko do obejrzenia".
9. **Manifest na logowaniu** — jedno zdanie oddzielające nas od „AI-art app".
10. **Higiena wobec AI** — jasna informacja w stopce Community: „Ten wariant
    nie korzysta z modeli językowych."

## Sektor 16 — Zakres techniczny (do rozbicia na PR-y)

### 16.1. Migracje

Numeracja jest **dynamiczna**: bierzemy pierwszy realnie wolny slot
w momencie merge'a (dziś `0026`).

| Plik (roboczy) | Zawartość |
|---|---|
| `<NN>_workspace_mode.sql` | `profiles.workspace_mode` enum + backfill `'mentor'` + trigger walidujący niezmienność w v2.0 |
| `<NN>_community_works.sql` | tabela `community_works` (opcja B — FK do `gallery_items`) + RLS + ban-check trigger |
| `<NN>_community_ratings.sql` | tabela `community_ratings` + `unique(work_id, rater_id)` + trigger `enforce_rating_cap` + trigger `close_after_cap` + RLS |
| `<NN>_community_aggregates.sql` | widok/tabela agregatów + trigger przeliczający po INSERT/UPDATE/DELETE |
| `<NN>_community_challenges.sql` | (etap 2) wyzwania tygodniowe + głosowanie „top 3" |

### 16.2. Endpointy

- `POST /api/onboarding/workspace` — wybór wariantu (jednorazowy, walidacja).
- `POST /api/community/works` — publikacja (rate-limit 20/h, `caption` ≤ 2000).
- `GET /api/community/works` — feed kursorowy (`created_at desc`, `LIMIT 20`).
- `POST /api/community/works/[id]/rate` — ocena (limit 25/h, walidacja 6 pól,
  transakcja z `FOR UPDATE`, ban-check).
- `GET /api/community/works/[id]` — praca + agregaty + lista oceniających.
- `POST /api/community/works/[id]/status` — autor/admin: `close` / `open`.

Wszystkie `/api/mentor/*` i `/api/profile/gemini-key` w wariancie Community
zwracają `403`.

### 16.3. Nowe komponenty

- `src/components/workspace/choose-atelier.tsx` — onboarding (§11.2).
- `src/components/community/work-card.tsx` — karta pracy z `ScoreBars`
  i `total_avg` serifem.
- `src/components/community/allow-rating-toggle.tsx` — `open`/`closed`
  przy publikacji.
- `src/components/community/rater-list.tsx` — awatary 25 oceniających.
- `src/components/community/medium-filter.tsx` — filtr po `medium`.

### 16.4. Zmiany w istniejących plikach

| Plik | Zmiana |
|---|---|
| `src/components/nav.tsx` | suffix logo wariantu, `StatusBadge` „WSPÓLNOTA" |
| `src/components/studio-rail.tsx` | `visibleIn` w `MODULES`, filtr w `StudioPanel` |
| `src/app/settings/page.tsx` | sekcja API/menedżera modeli tylko dla `mentor` (Community: `{workspaceMode === 'mentor' && <section>…</section>}`) |
| `src/components/session-provider.tsx` | dodać `workspaceMode` do `SessionContextValue` + odczyt `workspace_mode` w `loadModerationFlags` (jednym selekcie z `is_admin, is_banned`) |
| `src/components/auth-gate.tsx` | redirect do `ChooseAtelier` gdy `workspaceMode === null`; redirect między wariantami |
| `src/lib/profile-client.ts` | `workspace_mode` w tierze `full`, default `'mentor'` w JS na fallbacku |
| `src/lib/i18n/dictionaries/en.ts` + `pl.ts` | nowe namespace `workspace.*`, `onboarding.*` (rubryka = istniejące `skill.*`) |
| `src/components/atoms/season-stamp.tsx` + `nav.tsx` | `VERSION` → `2.0` w obu naraz (PR-WREL) |
| `src/app/api/profile/gemini-key/route.ts` | `403` gdy `workspace_mode !== 'mentor'` |
| `src/app/community/new/page.tsx` | wariant Community: pominięcie `GallerySelection.mentorHeader`/`mentorScores` w payloadzie |

### 16.5. Testy

**vitest:**
- `enforce_rating_cap` — 25 ocen OK, 26. odrzucona (test SQL).
- `computeAggregates` — 3 prace × różne N → poprawna średnia ważona.
- onboarding: `workspace_mode` ustawia się raz i nie da się podmienić
  z klienta (`PR-W2` test).
- `AuthGate`: `workspaceMode === null` + zalogowany → redirect;
  `'mentor'` + `/community` → redirect na `/stats`.

**playwright:**
- rejestracja → „Community" → `/community` → `/settings` bez sekcji API,
- rejestracja → „Mentor" → `/stats` → `/settings` z sekcją API,
- publikacja pracy + 25 ocen → karta pokazuje średnią i „Zamknięta
  krytyka (25/25)".

## Sektor 17 — Roadmapa v2.0

**Wave 0 — fundament:**

| PR | Zakres |
|---|---|
| PR-W1 | `<NN>_workspace_mode.sql` + trigger + backfill istniejących kont |
| PR-W2 | `ChooseAtelier` + `POST /api/onboarding/workspace` + `AuthGate` redirect |
| PR-W3 | `Nav` + `StudioRail` rozgałęzienie po `workspaceMode` + ochrona tras (klient w `AuthGate`, nie middleware — patrz §11.3) |
| PR-W4 | `/settings` bez API w Community; `/api/mentor/*` + `/api/profile/gemini-key` → `403` |

**Wave 1 — prace i oceny:**

| PR | Zakres |
|---|---|
| PR-W5 | `<NN>_community_works.sql` (FK do `gallery_items`) + `POST /api/community/works` + `CommunityWorkCard` (bez pasków) |
| PR-W6 | `<NN>_community_ratings.sql` (cap 25 + RLS) + endpoint oceny + formularz 6 pól |
| PR-W7 | `ScoreBars` na agregatach + `total_avg` + `rater_count` / limit |

**Wave 2 — statystyki Community:**

| PR | Zakres |
|---|---|
| PR-W8 | `<NN>_community_aggregates.sql` |
| PR-W9 | `/stats` wariantu Community: per medium, per tydzień, autor |
| PR-W10 | „Wybrane tygodnia" (top 5 po `total_avg` z 7 dni) |

**Wave 3 — przyciągnięcie ludzi spoza AI:**

| PR | Zakres |
|---|---|
| PR-W11 | Studio Journal |
| PR-W12 | Kręgi tematyczne + filtr |
| PR-W13 | Cotygodniowe wyzwanie + głosowanie „top 3" |

**Wave 4 — polish / opcjonalne:**

| PR | Zakres |
|---|---|
| PR-W14 | Wątki krytyki (mocne strony / do przemyślenia) |
| PR-W15 | Portfolio do PDF |
| PR-W16 | Kurator tygodnia |

**PR-WREL — release v2.0:**

- `VERSION` `1.x` → `2.0` w `nav.tsx` **i** `season-stamp.tsx` w tej samej zmianie.
- `package.json` `version` `0.2.0` → `0.3.0`.
- `CLAUDE.md` — sekcja „Stan projektu" dopisuje podział na dwa warianty.

## Sektor 18 — Kryteria „gotowe do produkcji" v2.0

1. Onboarding z wyborem atelier działa; wybór trwały i niezmienny z klienta
   bez jawnej akcji w `/settings`.
2. Konto Community nie widzi w `/settings` sekcji API ani w nawigacji żadnej
   pozycji mentora; `/api/mentor/*` i `/api/profile/gemini-key` zwracają `403`.
3. Praca po 25. ocenie jest niedostępna do dalszego oceniania — egzekwowane
   w API, triggerze i RLS, nie tylko w UI.
4. Średnie (praca / autor / medium / tydzień) liczone po stronie bazy
   i zgodne z ręcznym rachunkiem na 3 przypadkach testowych.
5. Wszystkie nowe stringi w `en.ts` (źródło prawdy) i `pl.ts` (komplet).
6. `vitest` pokrywa cap 25, średnią ważoną, onboarding i `AuthGate`.
7. `playwright` pokrywa oba warianty onboardingu.
8. `ScoreBars` w Community i Mentorze wyglądają identycznie — różni się
   tylko źródło danych.

## Sektor 19 — Pytania do rozstrzygnięcia przed startem

1. **Skala ocen** — 1–10 (jak mentor) czy 1–5?
   *(Rekomendacja: 1–10 — spójność z `scoreColor` i `ScoreBars`.)*
2. **6 kategorii rubryki** — te same co `SkillKey`
   (`anatomy/pose/line/color/light/detail`) czy własne?
   *(Rekomendacja: te same — mniej kodu, spójne UI.)*
3. **Waga ocen autora** — prosta czy ważona `rater_count`?
   *(Rekomendacja: ważona powyżej 10 prac.)*
4. **Route groups** — przenosimy `layout.tsx` do `(mentor)` / `(community)`,
   czy rozgałęziamy tylko komponenty? *(Rekomendacja: tylko komponenty;
   PR-W3 to potwierdza, middleware nie działa.)*
5. **Self-service zmiana wariantu** — v2.0 czy v2.1? *(Rekomendacja: v2.1.)*
6. **Kolejność migracji wobec PR-O1 (curated)** — kto bierze pierwszy slot?
7. **Publiczny profil `/u/[id]`** — czy osoba z wariantu Mentor widzi paski
   ocen Community po wejściu z linku? *(Rekomendacja: tak, tylko odczyt.)*
8. **Czy Część I ma pozostać w tym pliku** — czy wydzielić ją z powrotem do
   osobnego `docs/atelier-os-community-plan-v1.md`?
9. **Obraz `community_works`** — opcja A (`image_data base64`) czy B
   (FK `gallery_item_id`)? *(Rekomendacja: B.)*

## Sektor 20 — Aneks: stan po commit `d058e30`

Commit `chore: usuń implementację middleware i zastąp ją notatką` usunął
implementację `src/lib/supabase/middleware.ts`. Konsekwencje dla Części II:

1. **Ochrona tras działa dziś tylko po stronie klienta** (`AuthGate`). SSR
   nie zna `workspace_mode`, więc pierwsza klatka po wejściu na złą trasę
   może mignąć, zanim `AuthGate` przekieruje.
2. **Middleware z odczytem cookie** — opcjonalna faza 2, gdy mignięcie
   stanie się problemem UX. Cookie `atelier-os:workspace-mode` ustawiane
   w `ChooseAtelier` i przy loginie.
3. **Nie polegamy na middleware** przy `ChooseAtelier`. Nowy ekran trafia
   do `PUBLIC_EXACT`/`PUBLIC_PREFIXES` w `auth-gate.tsx` (i — jeśli
   przywrócimy middleware — do `isPublic` w `src/lib/supabase/middleware.ts`).
4. **`isPublic` w middleware** był wąski (`/privacy`, `/terms`). Przy
   przywracaniu middleware trzeba go rozszerzyć o `/onboarding/atelier`.
5. **`auth-gate.tsx` ma dziś łańcuch `PUBLIC_EXACT + PUBLIC_PREFIXES`** —
   nowy ekran dopisujemy jako prefiks `/onboarding`.

Ta sekcja NIE zmienia zakresu PR-W1 / PR-W2 (migracja + `ChooseAtelier` są
niezależne od middleware). Dotyczy wyłącznie PR-W3.

## Sektor 21 — Plan wdrożenia (2026-12-13)

### 21.1. Decyzje z Sektora 19

1. Skala **1–10**. 2. Rubryka = `SkillKey` (`anatomy/pose/line/color/light/detail`).
3. Średnia autora **ważona `rater_count` powyżej 10 prac**. 4. **Bez route groups** —
rozgałęzienie w komponentach + `AuthGate`. 5. Zmiana wariantu: v2.0 = informacja
w `/settings` (support), self-service w v2.1. 6. Migracje od `0034`.
7. `/u/[id]` pokazuje paski Community tylko do odczytu. 8. Część I zostaje.
9. Obraz: **opcja B** (FK `gallery_item_id`).

### 21.2. Korekty względem planu (stan kodu na 2026-12)

- `/stats` **zostaje w obu wariantach** jako moduł 01 — w Community renderuje
  statystyki wspólnoty (PR-W9) zamiast osobnej trasy `/community-stats`.
  Middleware i tak odsyła zalogowanych na `/stats`.
- `/api/mentor/*` nie istnieje — mentor to `POST /api/chat`. `403` dostają
  `/api/chat` i zapis klucza w `/api/profile/gemini-key` dla `community`.
  `NULL` (przed wyborem) przepuszczamy przy kluczu, bo rejestracja zapisuje
  klucz zaraz po pierwszym logowaniu; wybór Community czyści zapisane klucze.
- Oceny **tylko przez API** (service_role) — CLAUDE.md wymaga tego dla każdej
  treści widocznej dla innych. Cap 25 egzekwuje trigger z blokadą wiersza pracy
  (`FOR UPDATE`), więc API nie potrzebuje własnej transakcji.
- Galeria nie miała dotąd żadnego uploadu poza czatem z mentorem. Publikacja
  w `/critique/new` pozwala wybrać z galerii **albo** wgrać nowe zdjęcie
  (`ImageEditor` → `POST /api/gallery` → `gallery_item_id`).

### 21.3. Schemat (w miejsce utraconego §14.2)

- `profiles.workspace_mode` (`0034`) + `critique_default_open boolean`
  i `preferred_medium text` (ustawienia Community, §13).
- `community_works`: `id`, `user_id`, `gallery_item_id` (FK, cascade),
  `caption` ≤ 2000, `medium`, `status` `open|closed`, `created_at`,
  `updated_at`, `curated_at`, `curated_by`.
- `community_ratings`: `work_id`, `rater_id`, 6 × `smallint 1–10`,
  `strengths` / `to_consider` (≤ 500, opcjonalne — Sektor 15 #2 wpięty w ocenę),
  `created_at`, `primary key (work_id, rater_id)`.
- Widoki (`security_invoker`): `community_work_scores` (średnie per praca),
  `community_author_scores` (reguła ważenia), `community_medium_scores`.

### 21.4. Kolejność

Wave 0 (W1–W4) → Wave 1 (W5–W7) → Wave 2 (W8–W10) w tej sesji, razem
z Sektorem 15 #2 (krytyka w ocenie), #8 (praca „tylko do obejrzenia” =
`closed` od publikacji), #9 (manifest na stronie głównej) i #10 (stopka
„bez modeli językowych”). Wave 3–4 (Journal, kręgi, głosowanie, PDF,
kurator) — osobne zadania.

### 21.5. Stan (2026-12-13)

Zrobione: PR-W1–W10 (migracje `0034`–`0036` na produkcji), Sektor 15
#2, #8, #9, #10. Dodatkowo: w Community galeria, profil i karty postów
nie pokazują mentora; reset pasków mentora ukryty; ostrzeżenie, że
usunięcie zdjęcia z galerii usuwa pracę z krytyki razem z ocenami.

Nie zrobione: Wave 3–4, playwright dla obu ścieżek onboardingu (§16.5),
moderacja prac z krytyki w `/admin` (zgłoszenia, usuwanie),
powiadomienia o nowej ocenie, cookie wariantu w middleware (§20.2).

