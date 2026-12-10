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
- `.font-serif` (Cormorant): `liga`, `dlig`, `onum` (cyfry „książkowe"),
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
- E2E: `playwright` (`bun run test:e2e`). Szczególnie przydatne przy
  zmianach w `layout.tsx` / `nav.tsx`, gdzie różnice w `xl:px-64`
  i safe-area łatwo przeoczyć na pojedynczym widoku.

## Zmienne środowiskowe (SMTP / Brevo)

SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=<login SMTP z panelu Brevo>
SMTP_PASS=<klucz SMTP z panelu Brevo>
MAIL_FROM="Atelier OS <no-reply@twoja-zweryfikowana-domena.pl>"
