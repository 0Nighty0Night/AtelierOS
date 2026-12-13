import { describe, expect, it } from 'vitest';
import { emptyReactions, groupReactions, toggleReaction } from './reactions';

describe('toggleReaction', () => {
  it('dodaje pieczątkę i zwiększa licznik', () => {
    const next = toggleReaction(emptyReactions(), 'spark');
    expect(next.counts.spark).toBe(1);
    expect(next.mine).toEqual(['spark']);
  });

  it('drugie przełączenie to rollback do stanu wyjściowego', () => {
    const start = { counts: { spark: 3, leaf: 1, pen: 0 }, mine: ['leaf' as const] };
    expect(toggleReaction(toggleReaction(start, 'leaf'), 'leaf')).toEqual(start);
    expect(toggleReaction(toggleReaction(start, 'pen'), 'pen')).toEqual(start);
  });

  it('licznik nie schodzi poniżej zera', () => {
    const odd = { counts: { spark: 0, leaf: 0, pen: 0 }, mine: ['pen' as const] };
    expect(toggleReaction(odd, 'pen').counts.pen).toBe(0);
  });
});

describe('groupReactions', () => {
  it('zlicza per post, zaznacza moje i pomija nieznane rodzaje', () => {
    const map = groupReactions(
      [
        { post_id: 'a', user_id: 'me', kind: 'spark' },
        { post_id: 'a', user_id: 'x', kind: 'spark' },
        { post_id: 'a', user_id: 'x', kind: 'heart' },
        { post_id: 'b', user_id: 'x', kind: 'pen' },
      ],
      'me'
    );
    expect(map.get('a')).toEqual({ counts: { spark: 2, leaf: 0, pen: 0 }, mine: ['spark'] });
    expect(map.get('b')?.mine).toEqual([]);
  });
});
