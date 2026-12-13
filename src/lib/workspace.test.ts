import { describe, expect, it } from 'vitest';
import { visibleIn, workspaceRedirect } from './workspace';

describe('workspaceRedirect', () => {
  it('bez wyboru prowadzi każdą trasę na ekran wyboru', () => {
    expect(workspaceRedirect('/stats', null)).toBe('/onboarding/atelier');
    expect(workspaceRedirect('/onboarding/atelier', null)).toBeNull();
  });

  it('po wyborze nie zostawia na ekranie wyboru', () => {
    expect(workspaceRedirect('/onboarding/atelier', 'mentor')).toBe('/stats');
    expect(workspaceRedirect('/onboarding/atelier', 'community')).toBe('/critique');
  });

  it('Community nie wejdzie do mentora, krytyka jest wspólna', () => {
    expect(workspaceRedirect('/chat', 'community')).toBe('/critique');
    expect(workspaceRedirect('/critique/abc', 'mentor')).toBeNull();
    expect(workspaceRedirect('/critique/new', 'mentor')).toBe('/stats');
    expect(visibleIn('/critique', 'mentor')).toBe(false);
    expect(visibleIn('/critique/new', 'mentor')).toBe(false);
  });

  it('wspólne trasy i podobne prefiksy zostają', () => {
    expect(workspaceRedirect('/community', 'community')).toBeNull();
    expect(workspaceRedirect('/community', 'mentor')).toBeNull();
    expect(workspaceRedirect('/chatroom', 'community')).toBeNull();
  });

  it('visibleIn filtruje moduły', () => {
    expect(visibleIn('/chat', 'community')).toBe(false);
    expect(visibleIn('/critique', 'community')).toBe(true);
    expect(visibleIn('/settings', 'mentor')).toBe(true);
  });
});
