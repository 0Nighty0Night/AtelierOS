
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
