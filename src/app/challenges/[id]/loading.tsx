/**
 * Skeleton szczegółu wyzwania. Odpowiada docelowemu układowi:
 *   • powrót do listy (mała kreska),
 *   • nagłówek (eyebrow + tytuł + opis),
 *   • dwie karty Postęp / Seria (`sm:grid-cols-2`),
 *   • siatka dni (`paper-section`).
 */
export default function Loading() {
  return (
    <div className="space-y-8">
      <div className="skeleton h-3 w-20" />

      <header className="space-y-3">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton h-12 w-2/3 max-w-md" />
        <div className="skeleton h-4 w-full max-w-xl" />
      </header>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="skeleton h-32 rounded-3xl" />
        <div className="skeleton h-32 rounded-3xl" />
      </div>

      <div className="skeleton h-64 rounded-3xl" />
    </div>
  );
}
