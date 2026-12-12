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

