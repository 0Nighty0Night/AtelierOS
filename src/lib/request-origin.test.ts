import { describe, expect, it } from 'vitest';
import { safeNext } from './request-origin';
import { afterOnboarding, onboardingUrl } from './workspace';

describe('safeNext', () => {
  it('keeps same-site paths with their query', () => {
    expect(safeNext('/sketch?topic=hands#top')).toBe('/sketch?topic=hands#top');
  });

  it.each([null, '', 'sketch', 'https://evil.example', '//evil.example', '/\\evil.example', '/\t/evil.example', '/\n/evil.example'])(
    'falls back for %j',
    (value) => {
      expect(safeNext(value)).toBe('/stats');
      expect(safeNext(value, '/guide')).toBe('/guide');
    }
  );
});

describe('destination through onboarding', () => {
  it('returns to the page the new user came for', () => {
    const url = onboardingUrl('/critique/new?item=1');
    expect(afterOnboarding(url.slice(url.indexOf('?')))).toBe('/critique/new?item=1');
  });

  it('shows the guide when there was no particular page', () => {
    expect(onboardingUrl('/stats')).toBe('/onboarding/atelier');
    expect(afterOnboarding('')).toBe('/guide');
    expect(afterOnboarding('?next=//evil.example')).toBe('/guide');
  });
});
