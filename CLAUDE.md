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
- `src/lib/i18n/index.ts` eksportuje `dictionaries`, `translate`
  oraz typy `Dictionary` i `TranslationKey`. `translate` ma łańcuch
  fallbacków: `language[k]` → `en[k]` → sam `k`. Dzięki temu brak
  tłumaczenia pokazuje debugowalny klucz, a nie rzuca wyjątkiem
  w produkcji.
- Klucze dynamiczne (rangi, motywy) buduj z identyfikatora runtime:
  rangi → `rank.<id>.name` i `rank.<id>.description`, motywy →
  `theme.<id>.name` i `theme.<id>.description`.
  Uwaga: helpery typu `rankNameKey` / `themeNameKey` **jeszcze nie
  istnieją** w `src/lib/i18n/index.ts` — jeśli je dodasz, to właśnie
  tam, wraz z testem pokrywającym pełny zestaw id.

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
szerokości na 360 px: logo ~85 px + `StatusBadge` ~67 px + `SocialHub`
~60 px + avatar 28 px + wylogowanie 28 px + gapy ~16 px + `px-3`
(24 px) ≈ **308 px**.

Reguły, które to utrzymują — nie usuwaj ich bez ponownego przeliczenia:

- logo: `text-xl` (`sm:text-2xl`), wersja `(1.1v)` dopiero od `lg`,
- `StatusBadge` (`src/components/status-badge.tsx`): poniżej `sm` bez
  prefiksu „STATUS:", paddingi `px-2 py-0.5`, etykieta `text-[9px]`,
- `SocialHub` (`src/components/social-hub.tsx`): przyciski `h-7 w-7`
  (`sm:h-8 sm:w-8`), liczniki `h-3.5 min-w-3.5 text-[8px]`,
- ikona admina: dopiero od `sm` — na 360 px nie ma na nią miejsca,
- avatar i wylogowanie: `h-7 w-7` (`sm:h-8 sm:w-8`),
- wszystkie „wrażliwe" elementy mają `shrink-0`, więc ściska się tylko
  to, co naprawdę trzeba.

Dolny `<nav>` ma 6 pozycji — etykiety `text-[9px]` (`sm:text-[11px]`)
i `truncate`, żeby „Ustawienia" nie rozpychały paska.

## Zmienne środowiskowe (SMTP / Brevo)

SMTP_HOST=smtp-relay.brevo.com
SMTP_PORT=587
SMTP_USER=<login SMTP z panelu Brevo>
SMTP_PASS=<klucz SMTP z panelu Brevo>
MAIL_FROM="Atelier OS <no-reply@twoja-zweryfikowana-domena.pl>"
