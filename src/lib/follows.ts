/**
 * Logika obserwowania artystów (backlog #11).
 *
 * Moduł jest celowo czysty — bez Supabase, bez Reacta, bez `window`.
 * Dzięki temu da się go pokryć testem `vitest` bez mockowania klienta,
 * a warstwa UI (`/u/[id]`, feed w `/community`) tylko składa te funkcje
 * z odpowiedziami bazy.
 *
 * Model danych — `public.follows` (migracja 0022):
 *   follower_id uuid  → auth.users(id)
 *   followee_id uuid  → auth.users(id)
 *   created_at  timestamptz
 *   PK (follower_id, followee_id), check (follower_id <> followee_id)
 *
 * RLS: select dla wszystkich zalogowanych (potrzebne do liczników i listy
 * „obserwujący"), insert/delete tylko gdy `follower_id = auth.uid()`.
 */

export type FollowAction = 'follow' | 'unfollow';

/**
 * Czy kliknięcie w przycisk ma dodać, czy usunąć obserwację.
 *
 * Zwracamy AKCJĘ, nie nowy stan — dzięki temu reducer w komponencie nie
 * musi pamiętać, w którą stronę interpretować `!isFollowing`, a test
 * czyta się jak zdanie: „jeśli już obserwuję, to akcją jest unfollow".
 */
export function toggleFollowAction(isFollowing: boolean): FollowAction {
  return isFollowing ? 'unfollow' : 'follow';
}

/**
 * Liczniki obserwacji nigdy nie schodzą poniżej zera. Baza i UI mogą
 * się chwilowo rozjechać (optymistyczne dodanie + rollback), a wartość
 * ujemna w `font-mono` wygląda po prostu jak błąd.
 */
export function clampCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.trunc(value));
}

/**
 * Liczba obserwujących profil PO zmianie. `isFollowing` to stan PO
 * kliknięciu — funkcja jest czysta, więc i optymistyczna aktualizacja,
 * i rollback po błędzie idą dokładnie tą samą drogą.
 */
export function nextFollowerCount(
  current: number,
  isFollowing: boolean
): number {
  return clampCount(current + (isFollowing ? 1 : -1));
}

/**
 * Czy przycisk „Obserwuj" ma się w ogóle pokazać. Blokujemy:
 *  - brak sesji (nie wiemy, kto patrzy),
 *  - brak profilu docelowego (np. trasa jeszcze się ładuje),
 *  - obserwowanie samego siebie (`check` w bazie i tak by to odrzucił,
 *    ale lepiej nie pokazywać martwego przycisku).
 */
export function canFollow(
  viewerId: string | null | undefined,
  targetId: string | null | undefined
): boolean {
  if (!viewerId || !targetId) return false;
  return viewerId !== targetId;
}

/**
 * Lista ID do zapytania „prace obserwowanych". Zwraca `null`, gdy lista
 * jest pusta — wołający wtedy w ogóle pomija filtr zamiast wysyłać do
 * PostgREST puste `in ()`, które kończy się błędem składni.
 *
 * Przy okazji czyścimy duplikaty i puste stringi: `follows` ma PK
 * `(follower_id, followee_id)`, więc duplikat nie powinien się zdarzyć,
 * ale lista może przyjść z cache albo ze złączeniem dwóch źródeł.
 */
export function followingIdFilter(
  ids: readonly (string | null | undefined)[]
): string[] | null {
  const unique = new Set<string>();
  for (const id of ids) {
    if (!id) continue;
    const trimmed = id.trim();
    if (trimmed) unique.add(trimmed);
  }
  return unique.size === 0 ? null : Array.from(unique);
}
