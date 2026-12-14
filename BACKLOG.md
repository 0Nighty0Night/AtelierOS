## Backlog funkcji

**Status: wszystkie przyjęte pozycje zrobione** (stan na 2026-12-14, wydanie 1.0).

Nowe pomysły dopisuj na końcu sekcji „Nowe pomysły" z kolejnym numerem (numeracja jest stała — nie przenumerowuj). Gdy w rozmowie pojawi się sam numer, traktuj go jako polecenie wdrożenia tego wpisu: cel, ekran, dane, i18n, art-direction, test. Zasady realizacji: najpierw `en.ts`, potem `pl.ts`; UI z istniejących klas (`.card-atelier`, `.paper-section`, `.eyebrow`, `.hairline`, `<Ornament>`, `<SketchUnderline>`); zapis treści społecznościowych tylko przez route handlery; nowa tabela = migracja + RLS; każdy wpis kończ testem `vitest`.

### Zrobione

| # | Funkcja | Uwagi |
|---|---------|-------|
| 5 | Dziennik praktyki | zrobione |
| 8 | Backlog „do narysowania" | zrobione |
| 9 | Wyzwania 30-dniowe | zrobione |
| 10 | Referencje / mood board | zrobione |
| 11 | Obserwowanie artystów + feed | zrobione |
| 12 | Reakcje-pieczątki | zrobione |
| 13 | Adnotacje na marginesie | `work_notes` (0040), `/api/community/works/[id]/notes`, `MarginNotes` na `/critique/[id]`. |
| 14 | Poproś o krytykę | zrobione |
| 15 | Praca tygodnia / stół redakcyjny | zrobione |
| 20 | Seria dni jako ciągła linia | zrobione |
| 21 | Karta kolekcjonerska pracy | zrobione |
| 28 | Custom cursor: ołówek | Przełącznik w Ustawieniach, `PencilCursor`, `lib/cursor.ts`. |
| 32 | Motyw „auto" wg pory dnia | zrobione |
| 34 | Eksport portfolio do PDF | `/print/portfolio` + `window.print()` (bez zależności), link na profilu. |
| 38 | Tagi i filtry galerii | Wyszukiwanie po nazwie z `?q=` w URL. Filtry po typie/medium/temacie wymagają pól, których galeria nie ma — do rozważenia jako nowy pomysł. |
| 39 | Powiadomienia push (PWA) | `push_subscriptions` (0041), `lib/push.ts` (VAPID bez zależności), przełącznik w Ustawieniach. Wysyła się przy komentarzu i reakcji; działa dopiero po ustawieniu kluczy VAPID (`scripts/gen-vapid.mjs`, patrz CLAUDE.md). Powiadomienia o wyzwaniu i pracy tygodnia — niezrobione. |
| 40 | Tryb offline | Baner offline i kolejka zapisów praktyki (`lib/offline-queue.ts`). Szkicownik jako osobny moduł nie istnieje, więc offline obejmuje dziennik praktyki; Service Worker już cache’uje nawigacje. |
| 41 | Kadrowanie / obrót zdjęcia przed uploadem | zrobione |

### Nowe pomysły

_Na razie pusto — dopisuj tutaj (numer od 42)._
