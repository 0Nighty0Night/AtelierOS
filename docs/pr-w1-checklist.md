# PR-W1 — checklist startowy (Atelier OS · workspace_mode)

> **Do czego służy ten plik.** To skrót dla świeżej sesji asystenta po resecie
> pamięci. Pełen plan i uzasadnienie decyzji są w
> `docs/atelier-os-community-plan.md` (Część II, Sektory 9–20) — **tam jest
> źródło prawdy**. Ten plik tylko odpina pierwszy krok (PR-W1), żeby nie
> przeciążać kontekstu i nie zgadywać zakresu.

---

## 1. Starter-prompt (wklej to na nowej sesji)

> *(Sekcja 1 — starter-prompt — utracona przy commicie `2e0fbfe`.)*

---

## 2. Pliki do dodania do czatu (read-only)

**Obowiązkowo:**

- `docs/atelier-os-community-plan.md` — plan (źródło prawdy, Część II)
- `CLAUDE.md` — wytyczne
- `package.json` — stack i wersja
- `src/lib/types.ts` — do sprawdzenia, czy `workspace_mode` trafia tu
- `src/lib/profile-client.ts` — łańcuch fallbacków SELECT (tier `full`)

**Wzorce migracji (bardzo ważne — nie zgadujemy stylu):**

- `supabase/migrations/0016_admin.sql`
- `supabase/migrations/0020_ban_enforcement.sql`
- `supabase/migrations/0022_follows.sql`
- `supabase/migrations/0025_follows_ban.sql`

**Do PR-W2 (jeszcze nie teraz, ale warto mieć w kontekście):**

- `src/components/session-provider.tsx`
- `src/components/auth-gate.tsx`
- `middleware.ts` + `src/lib/supabase/middleware.ts` (stan po `d058e30` —
  to notatka, nie implementacja)
- `src/lib/i18n/dictionaries/en.ts`, `pl.ts`
- `src/components/drawing-profile-onboarding.tsx` (wzorzec ekranu wyboru)

**Lista braków do uzupełnienia przy PR-W3/W4 (zgłosić przy starcie):**

- pełne drzewo `src/app/api/mentor/` (albo `tree src/app/api`),
- `tree -L 3 src/app` (decyzja route groups).

---

## 3. Decyzje do podjęcia PRZED startem (Sektor 19)

Rekomendacje z planu — jeśli się zgadzasz, wklej w prompcie jedną linijkę:
`Decyzje z Sektora 19: 1–10, wspólna rubryka skill.*, opcja B (FK do gallery_items), route groups NIE.`

| # | Pytanie | Rekomendacja |
|---|---|---|
| 1 | Skala ocen | 1–10 (spójność z mentorem) |
| 2 | Rubryka 6 wymiarów | ta sama co `SkillKey` (`anatomy/pose/line/color/light/detail`) |
| 3 | Obraz `community_works` | B — FK `gallery_item_id` → `gallery_items` |
| 4 | Route groups `(mentor)/(community)` | NIE — rozgałęzienie w komponentach |
| 5 | Self-service zmiana wariantu | v2.1 |
| 6 | Kolejność migracji wobec PR-O1 | ustalimy przy merge (kto szybszy, ten bierze `0026`) |
| 7 | Paski ocen w `/u/[id]` dla Mentora | tak, tylko odczyt |
| 8 | Część I w planie | zostaje razem z Częścią II |
| 9 | Obraz `community_works` — opcja A vs B | B (jak #3) |

Decyzje #1, #2, #3, #4 rozstrzygnąć **przed PR-W1** (wpływają na schemat
i i18n przy PR-W5–W7, ale PR-W1 to tylko `workspace_mode`, więc formalnie
nie blokują — niemniej lepiej zapisać je z góry).

---

## 4. Zakres PR-W1 (twarde granice)

**W scope:**

1. Plik `supabase/migrations/NNNN_workspace_mode.sql` z:
   - `create type public.workspace_mode as enum ('mentor', 'community')`,
   - `alter table public.profiles add column workspace_mode public.workspace_mode` (domyślnie NULL),
   - `update public.profiles set workspace_mode = 'mentor'` — **backfill istniejących kont** (warunek `where workspace_mode is null`),
   - trigger `enforce_workspace_mode_immutable()` na `before update of workspace_mode`: blokuje zmianę, gdy `auth.uid() is not null` (czyli z klienta), a przepuszcza `service_role` / SQL (do supportu w v2.0),
   - indeks nie jest potrzebny — kolumna mało selektywna,
   - `select pg_notify('pgrst', 'reload schema');` na końcu,
   - komentarz nagłówkowy po polsku, zgodny ze stylem 0020/0022/0025,
   - `search_path = ''` + pełne kwalifikowanie (`public.profiles`, `auth.uid()`).

2. Komunikat `raise exception` po polsku z `errcode` (jak w `0016`).

**Poza scope (do PR-W2+):**

- `ChooseAtelier` — komponent Reacta (PR-W2),
- `POST /api/onboarding/workspace` (PR-W2),
- rozgałęzienie `Nav` / `StudioRail` (PR-W3),
- `workspaceMode` w `SessionProvider` (PR-W4),
- modyfikacje `profile-client.ts` (PR-W2 — dopiero gdy UI będzie tego używać),
- i18n klucze `workspace.*` / `onboarding.*` (PR-W2),
- `VERSION` w `nav.tsx` / `season-stamp.tsx` (PR-WREL).

**Kryterium akceptacji PR-W1:**

- Migracja wykonuje się idempotentnie (drugie uruchomienie nie wywala),
- istniejące konta mają `'mentor'`, nowe startują z `NULL`,
- próba `update profiles set workspace_mode='community' where id=auth.uid()`
  z klienta kończy się `raise exception`,
- `workspace_mode` widoczne w `select * from profiles limit 1`,
- schemat przeładowany (`pg_notify('pgrst', 'reload schema')`).

---

## 5. Uwagi techniczne zebrane wcześniej (nie zgubić)

- **`profile-client.ts` ma 5-tierowy fallback SELECT** (`full → admin → drawing → artistic → legacy`). `workspace_mode` trafia **tylko do tier `full`** (PR-W2), a w JS przy fallbacku ustawiamy `'mentor'` jako default. Dokładanie do `PROFILE_SELECT_BASE` złamie starsze bazy.
- **`source` (Sektor 11.1):** `workspace_mode` **NULL** dla nowych kont — bez tego `AuthGate` nie odróżni „jeszcze nie wybrał" od „wybrał mentor". Backfill dotyczy **wyłącznie istniejących** kont.
- **`middleware.ts` nie gate'uje po workspace** (po commicie `d058e30` to notatka). Ochrona tras w PR-W3 żyje w `AuthGate` (klient). To wpływa na PR-W3, **nie** na PR-W1.
- **`enforce_not_banned()`** używa `search_path = ''` (od 0020). Nowa funkcja workspace też ma być `search_path = ''` — spójność.
- **Bezpieczeństwo triggera immutability:** najbezpieczniejsze rozpoznanie „z klienta" to warunek `auth.uid() is not null and current_setting('role', true) <> 'service_role'` (service_role nie ustawia `auth.uid()` w kontekście service, ale dla pewności zostawiamy też ten warunek). Jeśli nie wiesz, jak rozpoznać rolę w danym deploymencie, **zapytaj** zamiast zgadywać.

---

## 6. Kontrola przed commitem

- [ ] Numer migracji sprawdzony (`ls supabase/migrations/ | tail`)
- [ ] Plik migracji ma nagłówek w stylu 0020/0022/0025 (co robi, od czego zależy, że idempotentny)
- [ ] `search_path = ''`, pełne kwalifikowanie w ciele funkcji
- [ ] `pg_notify('pgrst', 'reload schema');` na końcu
- [ ] Komunikat `raise exception` po polsku, z `errcode`
- [ ] **Brak** zmian w `src/**` w PR-W1 (jeśli się pojawiły — wyjaśnij, czemu są konieczne)
- [ ] **Brak** zmian w `VERSION` w `nav.tsx` / `season-stamp.tsx`
- [ ] **Brak** zmian w `pl.ts` / `en.ts` (klucze i18n do PR-W2)
