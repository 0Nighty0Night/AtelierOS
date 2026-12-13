import { describe, expect, it } from 'vitest';
import {
  AUTO_DAY_THEME_ID,
  AUTO_NIGHT_THEME_ID,
  resolveAutoThemeId,
} from './themes';

describe('resolveAutoThemeId', () => {
  it('przed 6:00 jest noc, od 6:00 dzień', () => {
    expect(resolveAutoThemeId(5)).toBe(AUTO_NIGHT_THEME_ID);
    expect(resolveAutoThemeId(6)).toBe(AUTO_DAY_THEME_ID);
  });

  it('do 19:59 dzień, od 20:00 noc', () => {
    expect(resolveAutoThemeId(19)).toBe(AUTO_DAY_THEME_ID);
    expect(resolveAutoThemeId(20)).toBe(AUTO_NIGHT_THEME_ID);
  });

  it('północ to noc', () => {
    expect(resolveAutoThemeId(0)).toBe(AUTO_NIGHT_THEME_ID);
  });
});
