# Atelier OS — wytyczne dla asystenta (Claude Code)

Aplikacja: Next.js (App Router) + Tailwind CSS v4 + Supabase. Interfejs
dwujęzyczny (PL/EN), instalowalny jako PWA (iOS/Android, tryb standalone).

## Zanim zaczniesz zmieniać kod

- Nie edytuj plików oznaczonych jako *read-only* — poproś najpierw
  o dodanie ich do czatu.
- Komentarze w kodzie pisz po polsku, spójnie z resztą repozytorium.
- Jeśli polecenie jest niejednoznaczne (np. „napraw pasek", „popraw UI")
  i nie widać pliku odpowiedzialnego za problem — zapytaj o plik
  i o oczekiwany układ, zamiast zgadywać.

## i18n

- `src/lib/i18n/dictionaries/en.ts` jest **źródłem prawdy**. Typ
  `Dictionary` jest z niego wyprowadzony, więc każdy nowy string dodaj
  najpierw tam, a potem w `pl.ts`. Brakujący lub nadmiarowy klucz
  w `pl.ts` wywali `tsc`.
- W komponentach używaj wyłącznie `useI18n()` → `t(...)`. Nie wstawiaj
  tekstów widocznych dla użytkownika bezpośrednio w JSX.
- `src/lib/i18n/index.ts` eksportuje `dictionaries`, `translate`,
  `skillLabelKey` oraz typy `Dictionary` i `TranslationKey`.
  `translate` ma łańcuch fallbacków: `language[k]` → `en[k]` → sam `k`.
  Dzięki temu brak tłumaczenia pokazuje debugowalny klucz, a nie rzuca
  wyjątkiem w produkcji.
- Klucze dynamiczne (rangi, motywy, umiejętności) buduj z identyfikatora
  runtime:
  - rangi → `rank.<id>.name` i `rank.<id>.description`,
  - motywy → `theme.<id>.name` i `theme.<id>.description`,
  - umiejętności → `skill.<id>` (przez istniejący `skillLabelKey`).
- Helpery `rankNameKey` / `themeNameKey` **jeszcze nie istnieją** —
  jeśli je dodajesz, umieść je w `src/lib/i18n/index.ts` i pokryj
  testem `vitest` (skrypt `test` w `package.json`; istnieje też
  `test:watch`). Dzięki temu pełen zestaw id z `RANKS` / `THEMES`
  będzie pilnowany automatycznie.

## Layout i bezpieczne obszary (notch, pasek gestów)

- `viewport.viewportFit` w `src/app/layout.tsx` **musi** zostać
  ustawione na `'cover'`. Bez tego `env(safe-area-inset-*)` zwraca 0
  i cała logika safe-area jest martwa.
- Klasy `.safe-area-header`, `.safe-area-main`, `.safe-area-nav`
  (w `src/app/globals.css`) są **jedynym właścicielem paddingu w osi
  pionowej** na swoich elementach. Reguły spoza `@layer` wygrywają
  z warstwą `utilities` w Tailwindzie v4 — dodanie obok np. `pt-20`
  daje cichy regres zależny od kolejności deklaracji.
- Te trzy klasy muszą być stosowane razem, na trzech warstwach:
  - `.safe-area-header` → `<header>` w `src/components/nav.tsx`,
  - `.safe-area-main`   → `<main>` w `src/app/layout.tsx`,
  - `.safe-area-nav`    → dolne `<nav>` w `src/components/nav.tsx`.

## Nawigacja na telefonie (< xl)

- Główna nawigacja to dolny pasek zakładek `MobileTabBar`
  (`src/components/mobile-tab-bar.tsx`, `xl:hidden`): Statystyki, Czat
  (Mentor) lub Społeczność + Krytyka (Community), Galeria, Znajomi, Więcej.
  Wysokość 3.5rem + `.safe-area-tabbar` mieści się w dolnym paddingu
  `.safe-area-main` (4rem) — nie zwiększaj pasku bez zmiany tego paddingu
  i wysokości `calc(100dvh-…)` na czacie.
- „Znajomi" i „Więcej" otwierają szufladki zdarzeniami okna
  (`OPEN_FRIENDS_EVENT`, `OPEN_STUDIO_EVENT`). Pływające FAB-y zniknęły;
  wylogowanie na telefonie jest w stopce szufladki Pracowni.
- Style `cyber` / `japan` skórują pasek w `ui-styles.css`
  (`nav.safe-area-tabbar`); w `japan` etykieta nagłówka strony jest pozioma
  poniżej `sm`.

## Wspólna oś strony

`FriendsRail` (prawy panel, `fixed`, ~16rem) wymaga **symetrycznej**
rezerwacji pasa po obu stronach. Klasa `xl:px-64` musi więc siedzieć
identycznie w trzech miejscach:

- `<header>`  → `src/components/nav.tsx`,
- `<main>`    → `src/app/layout.tsx`,
- `<nav>`     → `src/components/nav.tsx` (dolny pasek).

Zmiana w jednym z nich bez pozostałych dwóch rozjedzie logo względem
treści.

## Górny pasek na widoku telefonowym

Header mieści się w jednym rzędzie na 360 px (a nawet 320 px). Budżet
szerokości na 360 px: logo ~85 px + `StatusBadge` ~55–65 px +
`SocialHub` ~60 px + avatar 28 px + wylogowanie 28 px + gapy ~16 px
+ `px-3` (24 px) ≈ **300–310 px**.

Reguły, które to utrzymują — nie usuwaj ich bez ponownego przeliczenia:

- logo: `text-xl` (`sm:text-2xl`), wersja `(1.1v)` dopiero od `lg`,
  „OS" zawsze widoczne (`font-mono text-[9px]`),
- `StatusBadge` (`src/components/status-badge.tsx`): styl „wpisu
  w dzienniku" — **bez** obramowania pigułki, bez paddingu poziomego.
  Sama kropka + etykieta + cienkie podkreślenie w `::after` (gradient
  ku prawemu końcowi). Poniżej `sm` bez prefiksu „STATUS:" i z
  ciaśniejszym `tracking-[0.14em]`. `shrink-0` zostaje.
- `SocialHub` (`src/components/social-hub.tsx`): przyciski `h-7 w-7`
  (`sm:h-8 sm:w-8`), liczniki `h-3 min-w-3 text-[8px]`
  (`sm:h-3.5 sm:min-w-3.5 sm:text-[9px]`), z `ring-2 ring-canvas`
  (efekt „wybitej pieczątki").
- ikona admina: dopiero od `sm` — na 360 px nie ma na nią miejsca,
- avatar i wylogowanie: `h-7 w-7` (`sm:h-8 sm:w-8`),
- wszystkie „wrażliwe" elementy mają `shrink-0`, więc ściska się tylko
  to, co naprawdę trzeba.

Dolny `<nav>` ma 6 pozycji — etykiety `text-[9px]` (`sm:text-[11px]`)
i `truncate`, żeby „Ustawienia" nie rozpychały paska.

## System wizualny „atelier"

Cały interfejs dąży do wrażenia „papieru i atramentu" zamiast płaskiej,
kolorowej appki. Trzy filary:

**Papier i tło warstwowe (nie usuwaj, nie zwiększaj opacity):**

- `body::after` w `globals.css` — proceduralny szum SVG (`feTurbulence`),
  `opacity: 0.055`, `mix-blend-mode: overlay`, `z-index: 9999`,
  `pointer-events: none`. Działa **nad** portalami Reacta, więc ziarno
  jest spójne także w modalach.
- `layout.tsx` — dwa dekoracyjne `<div aria-hidden>` w tle:
  grid kratki 48×48 px (`-z-20`, `opacity: 0.05`, maska radialna)
  i gradient plam motywu (`-z-10`, `opacity: 0.22`).

**Typografia — `font-feature-settings` ustawione globalnie w `globals.css`:**

- `body`: `liga`, `kern`, `calt` (ligatury + kerning),
- `.font-serif` (Cormorant): `liga`, `dlig`, `lnum` (cyfry równe — oldstyle „0” wyglądało jak litera O),
- `.font-mono`: `tnum`, `lnum` (tabular — etykiety, ID, timestampy
  muszą się wyrównywać w pionie).

**Klasy pomocnicze z `globals.css` — używaj ich zamiast powtarzać inline:**

| Klasa             | Do czego                                                    |
|-------------------|-------------------------------------------------------------|
| `.hairline`       | Cienki rule z wygaszeniem końców — zamiast `border-b`/`border-t` do rozdzielania sekcji, nagłówków paneli, pól formularza. |
| `.eyebrow`        | Mono-kapsuła z kreską wiodącą — zamiast ad-hoc `font-mono text-[10px] uppercase tracking-[0.2em]` przy numerze modułu. |
| `.card-atelier`   | Karta z asymetrycznymi promieniami (`.4rem 1.1rem .4rem 1.1rem`) — do kart „kolekcjonerskich”, na które nie ma sensu łamać się na jednolitej siatce. |
| `.paper-section`  | Sekcja z papierową teksturą (`::before` + `mix-blend-mode: overlay`). Na hero, puste stany, panele z dłuższym tekstem. |
| `.display-serif`  | Duże serifowe słowo / liczba — zacieśniony tracking, oldstyle cyfry. Do nagłówków hero i „wielkich liczb”. |
| `.sketch-underline` | SVG-kreska pod tekstem (dziedziczy `currentColor`). Preferuj atom `<SketchUnderline>` z `src/components/atoms/`. |
| `.drop-cap`       | Inicjał akapitu w serifie. Do pustych stanów i dłuższych tekstów wprowadzających. |
| `.ink-shadow` / `.ink-shadow-lg` | Cień „atramentowy” z tintem `--c-primary` — karty / dropdown / modale. Zamiast generycznego `shadow-2xl`. |
| `.ornament`       | Linia + glif serifa + linia. Preferuj atom `<Ornament>` z `src/components/atoms/`. |

## Atomy redakcyjne (`src/components/atoms/`)

Trzy małe, reużywalne komponenty. **Nie powielaj ich inline w JSX** —
jeśli potrzebujesz ornamentu / podkreślenia / stopki, użyj atomu.

- `<Ornament>·</Ornament>` — separator (linia + glif + linia).
  `aria-hidden`, domyślna glifa `·`. Opcjonalnie własna glifa przez
  `children` (np. `✦`, `❦`). Styl bazowy: `.ornament`.
  Stosuj w pustych stanach (Galeria, Społeczność, Profil) i jako
  „oddech" między hero a treścią (Statystyki).
- `<SketchUnderline>{tekst}</SketchUnderline>` — wrapper na
  `.sketch-underline`. Kolor kreski dziedziczy z `currentColor`
  parentu, więc `text-accent` / `text-primary` na parencie wystarcza.
  Stosuj przy `<h1>`.
- `<SeasonStamp />` — stopka redakcyjna na dole `<main>` w `layout.tsx`
  (`01 · 1.1 · ROK`), `aria-hidden`, `'use client'` (bo `new Date()`
  w SSR zamroziłoby rok przy pierwszym renderze). Treść jest celowo
  czysto numeryczna — nie wymaga kluczy i18n.

## Wersja aplikacji w UI

Numer wersji żyje w dwóch miejscach:

- `VERSION` w `src/components/nav.tsx` — pokazywany jako `(1.1v)` od `lg`,
- `VERSION` w `src/components/atoms/season-stamp.tsx` — pokazywany jako
  `01 · 1.1 · ROK`.

Muszą być spójne. Jeśli podbijasz wersję, zmień **oba** w tej samej
zmianie — w przeciwnym razie header i stopka rozjadą się wizualnie.
(Uwaga: `version` w `package.json` to `0.1.0`; nie myl jej z numerem
wersji widocznym w UI.)

## Style interfejsu (`html[data-style]`)

Poza paletą (motyw) jest osobny **styl interfejsu**: `atelier` (domyślny,
brak atrybutu), `cyber`, `japan`. Lista i klucz `localStorage` w
`src/lib/ui-style.ts`, wybór w Ustawienia → Wygląd (`UiStylePicker`).
Styl nadpisuje tylko kształt, typografię, nawigację i ozdobniki w
`src/app/ui-styles.css` (importowany w `layout.tsx` po `globals.css`) — **nie ustawia `--c-*`**. Czcionki podmieniamy zmiennymi
na `<body>`; tła `data-bg="grid|blotch"` w `layout.tsx` są hakami dla
stylów. Wybór stylu proponuje motyw (`STYLE_THEME`: cyber → `neon`,
japan → `sakura`). Styl jest zapisywany tylko lokalnie (jak kursor).

## Palety motywów (`src/lib/themes.ts`)

Zasady art-direction, do trzymania przy każdej przyszłej zmianie palety:

- Akcent **nie może być analogiczny** do koloru wiodącego — inaczej
  motyw wygląda jak domyślny preset Material/Chakra/Tailwind.
- Żaden kolor nie jest „czysty" (100% saturacji). Wszystkie pigmenty
  są lekko zgaszone, jak farba rozrobiona na palecie.
- W dark modach **unikamy pary „granat + fiolet"** (Linktree / Tailwind
  violet) — to najczęstsza sygnatura palet generowanych automatycznie.
- W light modach **unikamy `#ffffff`** jako tła powierzchni — papier
  nie jest biały. Używamy `#fbf8f1` (kość słoniowa).
- Wartości `--c-*` w `:root` (globals.css) to **tylko fallback SSR**;
  realna paleta jest wstrzykiwana przez `themeScript` z `layout.tsx`
  (mapa `THEME_TOKENS` z `themes.ts`). Zmiana samych `:root` bez
  `themes.ts` nic nie da w runtime.

## Testy

- Unit/integracja: `vitest` (`bun run test` / `bun run test:watch`).
  Testy współdzielą środowisko z `@testing-library/react` + `jsdom`.
  Zbierane z `tests/**` **i** `src/**/*.test.ts(x)` (do 2026-12 tylko
  z `tests/**` — 6 plików w `src/lib` nigdy się nie wykonywało).
- Lint: `bun run lint` (`eslint .`, `eslint.config.mjs`, eslint-config-next 16).
  `next lint` nie istnieje w Next 16. `react-hooks/set-state-in-effect`
  jest ostrzeżeniem (wzorzec „wczytaj przy montowaniu” w ~50 miejscach).
- `next build` sprawdza typy (bez `ignoreBuildErrors`) — błąd TS blokuje build.
- E2E: `playwright` (`bun run test:e2e`). Szczególnie przydatne przy
  zmianach w `layout.tsx` / `nav.tsx`, gdzie różnice w `xl:px-64`
  i safe-area łatwo przeoczyć na pojedynczym widoku.

## Zmienne środowiskowe (SMTP / Brevo)

`NEXT_PUBLIC_APP_URL=https://atelieros.dev` jest **wymagane w produkcji**:
`getOrigin()` buduje z niego linki w mailach (reset hasła, potwierdzenie).
Bez niego origin pochodzi z nagłówków klienta (`X-Forwarded-Host`), które
da się podrobić → password reset poisoning. Tylko `http(s)://`.

SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=<login SMTP z panelu Brevo>
SMTP_PASS=<klucz SMTP z panelu Brevo>
# Powiadomienia push (#39) — parę kluczy wygeneruje `node scripts/gen-vapid.mjs`:
NEXT_PUBLIC_VAPID_PUBLIC_KEY=<klucz publiczny>
VAPID_PRIVATE_KEY=<klucz prywatny>
VAPID_SUBJECT=mailto:<twój adres>
MAIL_FROM="Atelier OS <no-reply@twoja-zweryfikowana-domena.pl>"

## Bezpieczeństwo danych (Supabase)

- **Zapis treści społecznościowych idzie wyłącznie przez route handlery**
  (service_role + `bannedResponseIfBanned` + `checkRateLimit` + zod).
  Klient (rola `authenticated`) NIE ma INSERT/UPDATE na: `posts` (poza
  `caption`), `gallery_items` (poza `name`, `mentor_*`), `post_comments`,
  `post_likes`, `thoughts`, `friendships`, `messages`. Nowa tabela
  z treścią widoczną dla innych → ten sam wzorzec, nie direct insert.
- `profiles`: trigger `trg_protect_privileged_columns` blokuje zmianę
  `is_admin` / `is_banned` / `banned_*` przez klienta. SELECT dla klienta
  jest **per kolumna** (bez `email`, `*_api_key_encrypted`, `banned_reason`,
  `banned_by`). **Nowa kolumna w `profiles` wymaga**
  `grant select (kolumna) on public.profiles to authenticated;`.
- Polityka UPDATE „own” bez listy kolumn = dziura. Ograniczaj kolumny
  przez `revoke update` + `grant update (kolumny)`.
- Po migracji dotykającej RLS sprawdź ją jako rola `authenticated`
  (`set local role authenticated` + `request.jwt.claims` w transakcji
  z `rollback`).
- Guard istnienia funkcji: `to_regprocedure('public.fn()')`, nie
  `to_regproc('public.fn()')` (z nawiasami zawsze zwraca NULL — przez to
  trigger banów na `follows` przez długi czas nie istniał).

## Dwa warianty konta: Mentor i Community

Plan: `docs/atelier-os-community-plan.md`, Część II (Sektory 9–21).

- `profiles.workspace_mode` (`'mentor' | 'community' | NULL`). NULL =
  nie wybrał → `AuthGate` prowadzi na `/onboarding/atelier`. Klient nie
  ustawi ani nie zmieni wariantu (trigger `trg_protect_workspace_mode`);
  robi to tylko `POST /api/onboarding/workspace`, raz.
- Wariant czytaj z `useSession().workspaceMode` (`undefined` = wczytuje się).
  Trasy tylko jednego wariantu i filtr modułów: `src/lib/workspace.ts`
  (`workspaceRedirect`, `visibleIn`) — nowa trasa wyłącznie dla jednego
  wariantu trafia do `ONLY_IN`.
- **Zero AI w Community:** żaden widok nie pokazuje mentora ani jego
  recenzji, sekcje AI w `/settings` nie istnieją w drzewie (nie CSS),
  `/api/chat` i zapis klucza AI zwracają 403 (`forbiddenIfCommunity`).
  Nowy ekran z mentorem = sprawdź, co widzi Community.
- Krytyka (`/critique`): `community_works` (FK do galerii),
  `community_ratings` (6 × `SkillKey`, 1–10, limit 25 w triggerze),
  średnie tylko z widoków `community_*_scores` — nie licz ich w JS.

## Stan projektu — snapshot (2026-12-13, po audycie i commitach do 7e04891)

Sekcja informacyjna. **Nie traktuj jej jako wytycznej**; jeśli rozjedzie
się z kodem lub bazą, prawdą jest kod i baza. Poprzedni snapshot podawał
PR-S1, PR-S2 i 0024/0025 jako zrobione, choć nie były — weryfikuj
w kodzie/bazie przed uznaniem czegoś za gotowe.

Plan modułu Społeczność: `docs/atelier-os-community-plan.md`. Notatki
robocze (szkice, stan maili, routing): `docs/notes/`.

**Zrobione:**

- Wave 0/1 (bezpieczeństwo): PR-S1 (ban-check w lajkach postów
  i wiadomości oraz `/api/friends`), PR-S2 (zgłoszenia: `0027_reports.sql`,
  `POST /api/reports`, sekcja „Zgłoszenia” w `/admin`,
  `/api/admin/dismiss-reports`), PR-S3 (`POST /api/posts`), PR-S4
  (`POST /api/gallery`), PR-S5 (`0025`), PR-S7.
- Audyt 2026-12-13: `0026` (eskalacja `is_admin`, wyciek e-maili),
  `0028` (posty/galeria tylko przez API), `0031` (dołączanie do cudzych
  grup, samoakceptacja znajomych, wiadomości z pominięciem API), `0032`
  (komentarze/lajki/myśli tylko przez API), `getOrigin()` z
  `NEXT_PUBLIC_APP_URL`, linki profilu tylko `http(s)`.
- Wave 2: PR-V1, PR-V2, PR-V3.
- PR-O1 „Wybrane” (`0029_curated.sql`, `/api/admin/curate`,
  `CuratedStrip` nad feedem, sekcja w `/admin`).
- Backlog #32: motyw „Auto” (dzień Atelier / noc Midnight Ink).
- Backlog #12: pieczątki ✦ ❦ ✍ (`0033_post_reactions.sql`,
  `/api/posts/[id]/react`, `src/lib/reactions.ts`) — obok serduszka.
- Backlog #21: karta pracy PNG („Pobierz kartę” w menu ⋯,
  `src/lib/work-card-image.ts`).
- Backlog #41: „Przygotuj zdjęcie” — obrót / kadr 1:1, 4:5 przy
  załącznikach w czacie (`ImageEditor`, `src/lib/crop.ts`).
- Pasek boczny: Ustawienia (09), a pod nimi Samouczek (10) jako ostatni moduł; nowe konto po wyborze atelier ląduje w /guide; praktyka 06,
  wyzwania 07, referencje 08.
- Część II planu, Wave 0–2 (PR-W1–W10): wariant konta, „Wybierz swoje
  atelier”, nawigacja/ustawienia/403 dla Community, krytyka rówieśnicza
  (`0034`–`0036`), statystyki Community, Wybrane tygodnia; z Sektora 15:
  krytyka „mocne strony / do przemyślenia”, „tylko do obejrzenia”,
  sekcja „Dwa atelier” na stronie głównej, stopka bez modeli językowych.
- Higiena: build z type-checkiem, działający lint, jeden manifest PWA
  (`public/manifest-app.json`).

**Do zrobienia:**

- Część II, Wave 3–4: Studio Journal, kręgi, głosowanie w wyzwaniach,
  wątki krytyki poza oceną, portfolio PDF, kurator tygodnia; zgłaszanie
  i usuwanie prac z krytyki w `/admin`; self-service zmiany atelier (v2.1).
- PR-S6 (opcjonalnie) — paginacja komentarzy (`.limit(200)` bez kursora).
- Wave 3: PR-R1 (`src/lib/clipboard.ts`), PR-R2 (atom `<Avatar>`).
- Wave 4/5: PR-D1 (`variant="studio"` skeletonu dla `/u/[id]`), PR-D2
  (`postCard.commentError`, spinner w `/p/[id]`), PR-O2
  (`CommunityEmptyState`), PR-O3 (`StatBar` bez `box-shadow`).
- PR-REL: `VERSION` `1.3` → `1.0` (wydanie 1.0 zrobione) w `nav.tsx` (`'1.3v'`) **i**
  `season-stamp.tsx` (`'1.3'`), `package.json` `0.1.0` → `0.2.0`.
  Warunki z Wave 0–2 są spełnione.
- Panel Supabase: włączyć „Leaked password protection” (Auth → Password
  security) — nie da się przez API.

**Migracje — stan faktyczny:**

- Od `0025` aplikowane przez Supabase MCP `apply_migration` — zapisane
  w `supabase_migrations.schema_migrations` (0025–0029, 0031–0036).
  Wcześniejsze szły ręcznie przez SQL Editor (brak zapisu w bazie).
- Pięć plików ma numer `0022_*`, `0024` nie istnieje, `0030` to
  `drawing_sessions` — historyczne, nie przenumerowujemy.
- `0037`: `posts.community_work_id` — post Community tworzy pracę do krytyki.
- `0038`: zdjęcie w praktyce; `0039` nie istnieje (numer pominięty); `0040`: `work_notes` (adnotacje); `0041`: `push_subscriptions`.
- `0042`: domyślny model Gemini = 2.5 Flash.
- `0043`: `admin_actions` (dziennik), `admin_notes`, `site_announcements` — pliku nie zastosowano automatycznie (brak MCP), uruchom w SQL Editor; kod działa bez niej (best-effort).
- `0044`: `profiles.portfolio_public` — publiczne portfolio za zgodą (/portfolio/[id]).
- **Następna wolna: `0045`.**

## Panel admina (`/admin`)

Zakładki: Przegląd (liczniki, wykresy 14 dni, dziennik), Konta (katalog +
kartoteka: ban, admin, notatki), Moderacja (zgłoszenia, Wybrane, bany),
Treści (posty/komentarze), Ogłoszenia (`AnnouncementBar` w layoucie),
Redakcja. Nowe działania admina: trasa w `src/app/api/admin/*` z
`requireAdmin()` + `logAdminAction()` (best-effort, nie blokuje operacji).
