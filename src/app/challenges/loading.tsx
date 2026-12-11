/**
 * Skeleton trasy `/challenges` — renderuje się natychmiast po nawigacji,
 * zanim klient zdąży odpytać Supabase. Wzorzec jak w `stats/loading.tsx`
 * i `profile/loading.tsx`, ale bez `PageSkeleton` (w repo go nie widziałem,
 * więc nie zgaduję API) — używamy `.skeleton` z globals.css, które jest
 * jedynym właścicielem shimmeru i tak.
 *
 * Blok-headery używają `rounded`-ów innych niż domyślne 0.75rem, żeby
 * przypominać docelowy układ (nagłówek + 2 karty w `sm:grid-cols-2`).
 */
export default function Loading() {
  return (
    <div className="space-y-8">
      <header className="space-y-3">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton h-12 w-3/4 max-w-md" />
        <div className="skeleton h-4 w-full max-w-xl" />
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="skeleton h-44 rounded-3xl" />
        <div className="skeleton h-44 rounded-3xl" />
      </div>
    </div>
  );
}
