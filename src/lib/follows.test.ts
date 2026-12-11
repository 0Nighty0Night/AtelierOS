import { describe, expect, it } from 'vitest';
import {
  canFollow,
  clampCount,
  followingIdFilter,
  nextFollowerCount,
  toggleFollowAction,
} from './follows';

describe('toggleFollowAction', () => {
  it('observing an artist that is not followed yet -> follow', () => {
    expect(toggleFollowAction(false)).toBe('follow');
  });

  it('clicking an already followed artist -> unfollow', () => {
    expect(toggleFollowAction(true)).toBe('unfollow');
  });
});

describe('clampCount', () => {
  it('keeps positive integers untouched', () => {
    expect(clampCount(7)).toBe(7);
  });

  it('never returns a negative counter', () => {
    expect(clampCount(-3)).toBe(0);
  });

  it('treats NaN / Infinity as zero instead of leaking them into the UI', () => {
    expect(clampCount(Number.NaN)).toBe(0);
    expect(clampCount(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it('truncates fractional input', () => {
    expect(clampCount(4.8)).toBe(4);
  });
});

describe('nextFollowerCount', () => {
  it('adds one after the viewer starts following', () => {
    expect(nextFollowerCount(11, true)).toBe(12);
  });

  it('subtracts one after the viewer unfollows', () => {
    expect(nextFollowerCount(11, false)).toBe(10);
  });

  it('stays at zero when an optimistic rollback runs on an empty counter', () => {
    expect(nextFollowerCount(0, false)).toBe(0);
  });
});

describe('canFollow', () => {
  it('allows signed-in viewers to follow other artists', () => {
    expect(canFollow('viewer', 'target')).toBe(true);
  });

  it('blocks following yourself', () => {
    expect(canFollow('same', 'same')).toBe(false);
  });

  it('blocks a missing session or a not-yet-loaded profile', () => {
    expect(canFollow(null, 'target')).toBe(false);
    expect(canFollow('viewer', undefined)).toBe(false);
  });
});

describe('followingIdFilter', () => {
  it('returns null for an empty list so callers skip the IN clause', () => {
    expect(followingIdFilter([])).toBeNull();
    expect(followingIdFilter([null, undefined, '   '])).toBeNull();
  });

  it('dedupes and trims ids', () => {
    expect(followingIdFilter([' a', 'b ', 'a'])).toEqual(['a', 'b']);
  });
});
