/**
 * Reakcje-pieczątki (backlog #12). Czysta logika — bez Reacta i Supabase,
 * żeby reduktor dało się przetestować w vitest.
 */

export const REACTION_KINDS = ['spark', 'leaf', 'pen'] as const;
export type ReactionKind = (typeof REACTION_KINDS)[number];

/**
 * Glify serifowe (nie emoji). `︎` wymusza wariant tekstowy ✍ —
 * bez niego iOS/Android rysują kolorową dłoń-emoji.
 */
export const REACTION_GLYPHS: Record<ReactionKind, string> = {
  spark: '✦',
  leaf: '❦',
  pen: '✍︎',
};

export interface ReactionState {
  counts: Record<ReactionKind, number>;
  mine: ReactionKind[];
}

export function emptyReactions(): ReactionState {
  return { counts: { spark: 0, leaf: 0, pen: 0 }, mine: [] };
}

export function isReactionKind(value: unknown): value is ReactionKind {
  return (REACTION_KINDS as readonly unknown[]).includes(value);
}

/**
 * Optymistyczne przełączenie pieczątki. Wywołane drugi raz z tym samym
 * `kind` cofa zmianę — tak robimy rollback po błędzie API.
 */
export function toggleReaction(
  state: ReactionState,
  kind: ReactionKind
): ReactionState {
  const active = state.mine.includes(kind);
  return {
    counts: {
      ...state.counts,
      [kind]: Math.max(0, state.counts[kind] + (active ? -1 : 1)),
    },
    mine: active ? state.mine.filter((k) => k !== kind) : [...state.mine, kind],
  };
}

/** Zlicza wiersze `post_reactions` per post (feed ładuje je hurtem). */
export function groupReactions(
  rows: ReadonlyArray<{ post_id: string; user_id: string; kind: string }>,
  myId: string | null
): Map<string, ReactionState> {
  const out = new Map<string, ReactionState>();
  for (const row of rows) {
    if (!isReactionKind(row.kind)) continue;
    const state = out.get(row.post_id) ?? emptyReactions();
    state.counts[row.kind] += 1;
    if (myId && row.user_id === myId) state.mine.push(row.kind);
    out.set(row.post_id, state);
  }
  return out;
}
