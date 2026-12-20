import { describe, expect, it } from 'vitest';
import {
  WORKSPACE_SWITCH_COOLDOWN_MS,
  canSwitch,
  nextChangeAt,
  switchCutoff,
} from './workspace-switch';

const NOW = new Date('2026-12-20T12:00:00.000Z');
const DAY = 24 * 60 * 60 * 1000;

describe('nextChangeAt', () => {
  it('bez wcześniejszej zmiany nie ma blokady', () => {
    expect(nextChangeAt(null)).toBeNull();
    expect(nextChangeAt(undefined)).toBeNull();
  });

  it('dodaje dokładnie 7 dni (string i Date)', () => {
    expect(nextChangeAt('2026-12-13T12:00:00.000Z')?.toISOString()).toBe('2026-12-20T12:00:00.000Z');
    expect(nextChangeAt(new Date('2026-12-01T00:00:00Z'))?.toISOString()).toBe('2026-12-08T00:00:00.000Z');
  });

  it('czyta format timestamptz z PostgREST', () => {
    expect(nextChangeAt('2026-12-13T12:00:00.123456+00:00')?.getTime()).toBe(
      Date.parse('2026-12-13T12:00:00.123Z') + WORKSPACE_SWITCH_COOLDOWN_MS
    );
  });

  it('nieczytelna data liczy się jak brak zmiany', () => {
    expect(nextChangeAt('nie-data')).toBeNull();
  });
});

describe('canSwitch', () => {
  it('pierwsza zmiana po wyborze jest wolna', () => {
    expect(canSwitch(null, NOW)).toBe(true);
  });

  it('blokuje przed upływem 7 dni', () => {
    expect(canSwitch(new Date(NOW.getTime() - 1 * DAY), NOW)).toBe(false);
    expect(canSwitch(new Date(NOW.getTime() - 7 * DAY + 1), NOW)).toBe(false);
  });

  it('pozwala równo po 7 dniach i później', () => {
    expect(canSwitch(new Date(NOW.getTime() - 7 * DAY), NOW)).toBe(true);
    expect(canSwitch(new Date(NOW.getTime() - 30 * DAY), NOW)).toBe(true);
  });

  it('data z przyszłości (rozjazd zegarów) blokuje', () => {
    expect(canSwitch(new Date(NOW.getTime() + DAY), NOW)).toBe(false);
  });
});

describe('switchCutoff', () => {
  it('jest spójne z canSwitch na granicy', () => {
    const cutoff = switchCutoff(NOW);
    expect(cutoff.toISOString()).toBe('2026-12-13T12:00:00.000Z');
    expect(canSwitch(cutoff, NOW)).toBe(true);
    expect(canSwitch(new Date(cutoff.getTime() + 1), NOW)).toBe(false);
  });
});
