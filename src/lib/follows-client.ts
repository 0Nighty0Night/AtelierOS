'use client';

import { createClient } from '@/lib/supabase/client';
import type { FollowAction } from '@/lib/follows';

/**
 * Klient Supabase dla grafu obserwacji (backlog #11).
 *
 * Warstwa cienka — cała logika „co kliknięcie znaczy" i „jak wygląda
 * licznik po zmianie" siedzi w `src/lib/follows.ts` (czystym, testowalnym
 * bez mocków). Tutaj tylko I/O: czytamy i zapisujemy wiersze `follows`.
 *
 * Wszystkie funkcje są ciche na błędach (zwracają `false` / `0`) — jeśli
 * migracja 0022 nie została jeszcze uruchomiona, profil i feed po prostu
 * pokażą zero obserwacji zamiast wywalać całą stronę.
 */

export interface FollowCounts {
  followers: number;
  following: number;
}

/**
 * Liczniki dla profilu. Dwa `head: true` — PostgREST zwraca sam `count`,
 * nie ciągnie wierszy. Zapytania lecą równolegle, więc narzut to jedno
 * RTT, nie dwa.
 */
export async function loadFollowCounts(
  userId: string | null | undefined
): Promise<FollowCounts> {
  if (!userId) return { followers: 0, following: 0 };
  try {
    const supabase = createClient();
    const [followersResult, followingResult] = await Promise.all([
      supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('followee_id', userId),
      supabase
        .from('follows')
        .select('*', { count: 'exact', head: true })
        .eq('follower_id', userId),
    ]);
    if (followersResult.error || followingResult.error) {
      return { followers: 0, following: 0 };
    }
    return {
      followers: followersResult.count ?? 0,
      following: followingResult.count ?? 0,
    };
  } catch {
    return { followers: 0, following: 0 };
  }
}

/**
 * Czy `viewerId` obserwuje `targetId`. `false` przy: braku sesji, próbie
 * obserwacji samego siebie, błędzie bazy. Bezpieczna wartość domyślna —
 * przycisk pokaże „Obserwuj”, a ewentualny duplikat insertu odrzuci PK.
 */
export async function isFollowing(
  viewerId: string | null | undefined,
  targetId: string | null | undefined
): Promise<boolean> {
  if (!viewerId || !targetId || viewerId === targetId) return false;
  try {
    const supabase = createClient();
    const { data, error } = await supabase
      .from('follows')
      .select('follower_id')
      .eq('follower_id', viewerId)
      .eq('followee_id', targetId)
      .maybeSingle();
    if (error) return false;
    return !!data;
  } catch {
    return false;
  }
}

/**
 * Wykonuje przełączenie obserwacji. Zwraca `true` przy sukcesie.
 *
 * Rollback po błędzie leży po stronie komponentu — tylko UI wie, jak
 * cofnąć własne optymistyczne liczniki. Tutaj nie próbujemy „naprawiać”
 * stanu, tylko mówimy: udało się / nie udało się.
 *
 * Duplikat insertu (`23505` = unique_violation) traktujemy jako sukces:
 * podwójny klik wystrzelił dwa razy, ale końcowy stan bazy jest zgodny
 * z intencją użytkownika (obserwuje).
 */
export async function toggleFollow(
  viewerId: string | null | undefined,
  targetId: string | null | undefined,
  action: FollowAction
): Promise<boolean> {
  if (!viewerId || !targetId || viewerId === targetId) return false;
  try {
    const supabase = createClient();

    if (action === 'follow') {
      const { error } = await supabase.from('follows').insert({
        follower_id: viewerId,
        followee_id: targetId,
      });
      if (!error) return true;
      return error.code === '23505';
    }

    const { error } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', viewerId)
      .eq('followee_id', targetId);
    return !error;
  } catch {
    return false;
  }
}
