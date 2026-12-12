/**
 * Szkielet listy kart postów — wspólny dla dwóch miejsc:
 *
 *   • `PageSkeleton variant="feed"` (`src/components/loading-skeleton.tsx`),
 *     renderowany przez `src/app/community/loading.tsx` podczas nawigacji,
 *   • stan `loading` w `/community/page.tsx` — pierwsze wejście i zmiana
 *     sortowania.
 *
 * DLACZEGO OSOBNY PLIK
 * --------------------
 * Wcześniej ten sam blok był zduplikowany (pętla `[0,1,2].map(...)`)
 * w `loading-skeleton.tsx` i w `community/page.tsx`, ale z RÓŻNĄ animacją:
 * jeden używał `.skeleton` (shimmer z globals.css), drugi `animate-pulse
 * bg-surface-2`. Efekt był widoczny jako „flash” — skeleton z `loading.tsx`
 * znikał, a po chwili pojawiał się inny, pulsujący. Jeden komponent = jedno
 * miejsce do zmiany = brak rozjazdu na przyszłość.
 *
 * Kształt karty MUSI odpowiadać `PostCard` (avatar 9×9 + dwie linie
 * nagłówka, obraz 1:1, dwie linie podpisu), inaczej po wczytaniu treść
 * „przeskakuje” w dół. Klasa `.skeleton` (globals.css) daje shimmer spójny
 * z resztą aplikacji i respektuje `prefers-reduced-motion`.
 *
 * To Server Component (bez `use client`) — treść jest w pełni statyczna.
 * Importowany przez `community/page.tsx` (`'use client'`) trafia do bundla
 * klienta, ale nie ma tu hooków ani zdarzeń, więc nie ma to znaczenia.
 */

export function PostCardsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-6">
      {Array.from({ length: count }, (_, i) => (
        <div
          key={i}
          className="overflow-hidden rounded-3xl border border-line bg-surface/70"
        >
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="skeleton h-9 w-9 rounded-full" />
            <div className="space-y-1.5">
              <div className="skeleton h-3 w-24" />
              <div className="skeleton h-2 w-12" />
            </div>
          </div>
          <div className="skeleton aspect-square w-full rounded-none" />
          <div className="space-y-2 p-4">
            <div className="skeleton h-3 w-2/3" />
            <div className="skeleton h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}
