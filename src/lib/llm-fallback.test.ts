import { describe, expect, it, vi } from 'vitest';
import {
  LlmError,
  backoffDelay,
  callWithFallback,
  parseRetryAfter,
  type FallbackLogEvent,
  type LlmAttempt,
} from './llm-fallback';

/** Model, który kolejno zwraca podane wyniki (string = sukces, liczba = błąd HTTP, 'net' = błąd sieci). */
function fake(model: string, script: Array<string | number | 'net'>, provider: 'gemini' | 'groq' = 'gemini') {
  const calls: number[] = [];
  const attempt: LlmAttempt = {
    provider,
    model,
    run: vi.fn(async () => {
      const step = script[Math.min(calls.length, script.length - 1)];
      calls.push(1);
      if (step === 'net') throw new TypeError('fetch failed');
      if (typeof step === 'number') throw new LlmError(`HTTP ${step}`, step);
      return step;
    }),
  };
  return { attempt, calls };
}

function opts(events: FallbackLogEvent[] = []) {
  return {
    sleep: vi.fn(async () => {}),
    random: () => 0.5,
    log: (e: FallbackLogEvent) => events.push(e),
  };
}

describe('callWithFallback', () => {
  it('ponawia 429 i 503 na tym samym modelu, potem odpowiada', async () => {
    const a = fake('g-main', [429, 503, 'ok']);
    const o = opts();
    const r = await callWithFallback([a.attempt], o);
    expect(r).toMatchObject({ text: 'ok', model: 'g-main', fallbacks: 0 });
    expect(a.calls).toHaveLength(3);
    expect(o.sleep).toHaveBeenCalledTimes(2);
  });

  it('po wyczerpaniu ponowień przechodzi do kolejnych modeli w kolejności', async () => {
    const main = fake('g-main', [503]);
    const cheap = fake('g-cheap', [500]);
    const other = fake('q-main', ['z groq'], 'groq');
    const events: FallbackLogEvent[] = [];
    const r = await callWithFallback([main.attempt, cheap.attempt, other.attempt], { ...opts(events), retries: 1 });
    expect(r).toMatchObject({ text: 'z groq', provider: 'groq', fallbacks: 2 });
    expect([main.calls.length, cheap.calls.length, other.calls.length]).toEqual([2, 2, 1]);
    expect(events.filter((e) => e.type === 'fallback').map((e) => 'to' in e && e.to)).toEqual([
      'gemini:g-cheap',
      'groq:q-main',
    ]);
  });

  it('błąd sieci i timeout traktuje jak przejściowe', async () => {
    const a = fake('g-main', ['net', 'ok']);
    expect((await callWithFallback([a.attempt], opts())).text).toBe('ok');
  });

  it('nie ponawia 401 na modelu użytkownika i nie przechodzi do innego dostawcy', async () => {
    const main = fake('g-main', [401]);
    const other = fake('q-main', ['nie powinno'], 'groq');
    await expect(callWithFallback([main.attempt, other.attempt], opts())).rejects.toMatchObject({ status: 401 });
    expect(main.calls).toHaveLength(1);
    expect(other.calls).toHaveLength(0);
  });

  it('400 na zapasowym modelu tylko go pomija', async () => {
    const main = fake('g-main', [503]);
    const vision = fake('q-novision', [400], 'groq');
    const last = fake('g-last', ['ok']);
    const r = await callWithFallback([main.attempt, vision.attempt, last.attempt], { ...opts(), retries: 0 });
    expect(r.model).toBe('g-last');
    expect(vision.calls).toHaveLength(1);
  });

  it('gdy wszystko zawiedzie, zwraca błąd modelu użytkownika', async () => {
    const main = fake('g-main', [503]);
    const other = fake('q-main', [500], 'groq');
    await expect(callWithFallback([main.attempt, other.attempt], { ...opts(), retries: 0 })).rejects.toMatchObject({
      status: 503,
    });
  });

  it('szanuje retry-after (z limitem) i przerywa po budżecie czasu', async () => {
    const a: LlmAttempt = {
      provider: 'gemini',
      model: 'g',
      run: vi.fn(async () => {
        throw new LlmError('slow down', 429, 3_000);
      }),
    };
    const o = opts();
    await expect(callWithFallback([a], { ...o, retries: 1 })).rejects.toMatchObject({ status: 429 });
    expect(o.sleep).toHaveBeenCalledWith(3_000);

    let clock = 0;
    const b = fake('g', [503]);
    const sleep = vi.fn(async (ms: number) => {
      clock += ms;
    });
    await expect(
      callWithFallback([b.attempt], { sleep, random: () => 1, now: () => clock, budgetMs: 1_000, baseDelayMs: 600, retries: 5 })
    ).rejects.toMatchObject({ status: 503 });
    expect(b.calls.length).toBeLessThan(6);
  });
});

describe('pomocnicze', () => {
  it('parseRetryAfter czyta sekundy i datę', () => {
    expect(parseRetryAfter('2')).toBe(2000);
    expect(parseRetryAfter(new Date(10_000).toUTCString(), 4_000)).toBe(6000);
    expect(parseRetryAfter('bzdura')).toBeUndefined();
    expect(parseRetryAfter(null)).toBeUndefined();
  });

  it('backoff rośnie wykładniczo i ma sufit', () => {
    const o = { baseDelayMs: 500, maxDelayMs: 4000, random: () => 1 };
    expect([0, 1, 2, 3, 6].map((t) => backoffDelay(t, o))).toEqual([500, 1000, 2000, 4000, 4000]);
    expect(backoffDelay(0, o, 99_000)).toBe(4000);
  });
});
