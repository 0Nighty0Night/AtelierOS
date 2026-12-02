import { describe, it, expect, beforeEach } from 'vitest';
import {
  RATE_LIMITS,
  __resetRateLimitForTests,
  checkRateLimit,
} from '@/lib/rate-limit';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

describe('checkRateLimit', () => {
  beforeEach(() => {
    __resetRateLimitForTests();
  });

  it('exposes the agreed policy values', () => {
    expect(RATE_LIMITS.chat.policies).toHaveLength(2);
    expect(RATE_LIMITS.chat.policies[0]).toEqual({
      windowMs: 10 * MINUTE,
      max: 20,
    });
    expect(RATE_LIMITS.chat.policies[1]).toEqual({ windowMs: DAY, max: 200 });
    expect(RATE_LIMITS.posts.policies[0]).toEqual({
      windowMs: HOUR,
      max: 20,
    });
    expect(RATE_LIMITS.comments.policies[0]).toEqual({
      windowMs: HOUR,
      max: 60,
    });
    expect(RATE_LIMITS.messages.policies[0]).toEqual({
      windowMs: HOUR,
      max: 100,
    });
    expect(RATE_LIMITS.friendRequests.policies[0]).toEqual({
      windowMs: HOUR,
      max: 30,
    });
    expect(RATE_LIMITS.thoughts.policies[0]).toEqual({
      windowMs: HOUR,
      max: 20,
    });
    expect(RATE_LIMITS.aiKeys.policies[0]).toEqual({
      windowMs: HOUR,
      max: 10,
    });
    expect(RATE_LIMITS.likes.policies[0]).toEqual({
      windowMs: HOUR,
      max: 120,
    });
  });

  it('allows requests under the limit', () => {
    const start = 1_000_000;
    for (let i = 0; i < 20; i++) {
      expect(checkRateLimit('chat', 'user-1', start + i * SECOND).ok).toBe(
        true
      );
    }
  });

  it('blocks the 21st chat request and returns a positive Retry-After', () => {
    const start = 1_000_000;
    for (let i = 0; i < 20; i++) {
      expect(checkRateLimit('chat', 'user-1', start + i * SECOND).ok).toBe(
        true
      );
    }
    const blocked = checkRateLimit('chat', 'user-1', start + 20 * SECOND);
    expect(blocked.ok).toBe(false);
    // Oldest entry sits at `start`; it falls off at start + 10 min.
    expect(blocked.retryAfterSeconds).toBeGreaterThan(570);
    expect(blocked.retryAfterSeconds).toBeLessThanOrEqual(600);
  });

  it('frees 10-minute slots once the window slides', () => {
    const start = 1_000_000;
    for (let i = 0; i < 20; i++) {
      checkRateLimit('chat', 'user-1', start + i * SECOND);
    }
    expect(checkRateLimit('chat', 'user-1', start + 20 * SECOND).ok).toBe(
      false
    );
    // After the very first entry falls off, one slot opens.
    const afterWindow = start + 10 * MINUTE + SECOND;
    expect(checkRateLimit('chat', 'user-1', afterWindow).ok).toBe(true);
  });

  it('enforces the daily chat cap independently of the 10-minute window', () => {
    // 10 batches of 20 requests. Batches are spaced 11 minutes apart so that
    // consecutive batches do not overlap inside a 10-minute window, meaning
    // the only remaining cap once we reach 200 is the daily one.
    const start = 0;
    for (let batch = 0; batch < 10; batch++) {
      const base = start + batch * 11 * MINUTE;
      for (let i = 0; i < 20; i++) {
        expect(
          checkRateLimit('chat', 'user-1', base + i * SECOND).ok
        ).toBe(true);
      }
    }
    // 200 requests already in the trailing 24h window → 201st must be blocked.
    const overflow = start + 110 * MINUTE;
    const blocked = checkRateLimit('chat', 'user-1', overflow);
    expect(blocked.ok).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it('isolates identities', () => {
    const start = 0;
    for (let i = 0; i < 20; i++) {
      checkRateLimit('chat', 'user-a', start + i * SECOND);
    }
    expect(checkRateLimit('chat', 'user-a', start + 20 * SECOND).ok).toBe(
      false
    );
    expect(checkRateLimit('chat', 'user-b', start + 20 * SECOND).ok).toBe(
      true
    );
  });

  it('isolates scopes', () => {
    const start = 0;
    for (let i = 0; i < 60; i++) {
      checkRateLimit('comments', 'user-a', start + i * SECOND);
    }
    expect(
      checkRateLimit('comments', 'user-a', start + 60 * SECOND).ok
    ).toBe(false);
    expect(
      checkRateLimit('messages', 'user-a', start + 60 * SECOND).ok
    ).toBe(true);
  });

  it('__resetRateLimitForTests clears every bucket', () => {
    const start = 0;
    for (let i = 0; i < 20; i++) {
      checkRateLimit('chat', 'user-a', start + i * SECOND);
    }
    expect(checkRateLimit('chat', 'user-a', start + 20 * SECOND).ok).toBe(
      false
    );
    __resetRateLimitForTests();
    expect(checkRateLimit('chat', 'user-a', start + 20 * SECOND).ok).toBe(
      true
    );
  });
});
