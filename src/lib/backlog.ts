/**
 * Logika czysta dla backlogu „do narysowania" (#8).
 *
 * Trzymana osobno od komponentów, żeby dało się ją pokryć testem `vitest`:
 * sortowanie, przeliczanie `position` po przeniesieniu (DnD + fallback
 * klawiaturowy) oraz deterministyczny obrót fiszki (`tiltDeg`).
 *
 * `position` w bazie jest „sparse" (co `POSITION_STEP`), więc przeniesienie
 * aktualizuje maksymalnie dwa wiersze — bez reindeksacji całej listy.
 * Reindeks zdarza się TYLKO gdy brak luzu między sąsiadami (newPosition
 * wychodzi poza przedział `(low, high)`).
 */

export interface BacklogItem {
  id: string;
  user_id: string;
  title: string;
  note: string | null;
  position: number;
  pinned: boolean;
  done_at: string | null;
  created_at: string;
}

/** Krok, o jaki rozsuwamy `position` — 100 daje dużo miejsca na inserty. */
export const POSITION_STEP = 100;

/**
 * Sortowanie: przypięte na górze, potem po `position`, potem po `created_at`.
 * `done_at` celowo nie wpływa na sortowanie — sekcje „open"/„done" rozdziela
 * `splitDone()`.
 */
export function sortBacklog(items: BacklogItem[]): BacklogItem[] {
  return [...items].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (a.position !== b.position) return a.position - b.position;
    return a.created_at < b.created_at ? -1 : 1;
  });
}

/** Rozdzielenie na dwie sekcje: „do zrobienia" i „zrobione". */
export function splitDone(items: BacklogItem[]): {
  open: BacklogItem[];
  done: BacklogItem[];
} {
  const sorted = sortBacklog(items);
  return {
    open: sorted.filter((i) => !i.done_at),
    done: sorted.filter((i) => i.done_at),
  };
}

/**
 * `position` dla NOWEJ pozycji w danym buckecie (`pinned` true/false).
 * Przy pustym buckecie zwraca `POSITION_STEP` (nie 0), żeby kolejne
 * wstawki „poniżej" miały luz do ułamkowego środka.
 */
export function nextPosition(items: BacklogItem[], pinned: boolean): number {
  const pool = items.filter((i) => i.pinned === pinned);
  if (pool.length === 0) return POSITION_STEP;
  return Math.max(...pool.map((i) => i.position)) + POSITION_STEP;
}

/** Wynik `reorderPositions()` — lista wierszy do zapisu i flaga reindeksacji. */
export interface ReorderResult {
  updates: Array<{ id: string; position: number }>;
  reindexed: boolean;
}

/**
 * Przeliczenie `position` po przeniesieniu `fromId` **przed** `toId`.
 *
 * - `toId === null` → wstaw na koniec bucketu.
 * - `toId === fromId` → no-op.
 * - Bucket = pozycje z tej samej wartości `pinned`; przenoszenie między
 *   grupami jest zabronione (pin jest osobnym przełącznikiem).
 * - Pozycje `done_at != null` są pomijane — sekcji „zrobione" nie reorderujemy.
 *
 * Gdy brak luzu między sąsiadami, zwraca reindeksację całego bucketu
 * w docelowej kolejności (`reindexed: true`).
 */
export function reorderPositions(
  items: BacklogItem[],
  fromId: string,
  toId: string | null
): ReorderResult {
  const from = items.find((i) => i.id === fromId);
  if (!from) return { updates: [], reindexed: false };
  if (toId === fromId) return { updates: [], reindexed: false };

  const bucket = items
    .filter((i) => !i.done_at && i.pinned === from.pinned)
    .sort((a, b) => a.position - b.position);

  if (toId !== null) {
    const to = items.find((i) => i.id === toId);
    if (!to || to.pinned !== from.pinned || to.done_at) {
      return { updates: [], reindexed: false };
    }
  }

  const withoutFrom = bucket.filter((i) => i.id !== from.id);

  let insertAt: number;
  if (toId === null) {
    insertAt = withoutFrom.length;
  } else {
    const target = withoutFrom.findIndex((i) => i.id === toId);
    insertAt = target === -1 ? withoutFrom.length : target;
  }

  const before = withoutFrom[insertAt - 1];
  const after = withoutFrom[insertAt];
  const low = before ? before.position : 0;
  const high = after ? after.position : low + POSITION_STEP * 2;
  const newPosition = Math.floor((low + high) / 2);

  if (newPosition <= low || newPosition >= high) {
    // Brak luzu — reindeksujemy bucket w docelowej kolejności.
    const reindexedOrder = [
      ...withoutFrom.slice(0, insertAt),
      from,
      ...withoutFrom.slice(insertAt),
    ];
    const reindexed = reindexedOrder.map((it, idx) => ({
      id: it.id,
      position: (idx + 1) * POSITION_STEP,
    }));
    return { updates: reindexed, reindexed: true };
  }

  return {
    updates: [{ id: from.id, position: newPosition }],
    reindexed: false,
  };
}

/**
 * Deterministyczny obrót fiszki (art-direction #8: −0.4°…0.4°).
 * Ten sam `id` → ten sam kąt w każdym renderze (SSR + klient), więc obrót
 * nie „migocze" przy re-renderze.
 */
export function tiltDeg(id: string): number {
  // FNV-1a — prosty i stabilny hash identyfikatora.
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  const unit = (h >>> 0) / 0xffffffff; // 0..1
  return Number((unit * 0.8 - 0.4).toFixed(3));
}
