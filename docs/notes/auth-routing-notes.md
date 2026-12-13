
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

