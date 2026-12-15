import { describe, expect, it } from 'vitest';
import { artistCardRarity, artistCardSerial, readArtistCardStyle } from './artist-card-style';

describe('artist-card-style', () => {
  it('numer jest stały i czterocyfrowy', () => {
    expect(artistCardSerial('ala')).toBe(artistCardSerial('ala'));
    expect(artistCardSerial('ala')).toMatch(/^\d{4}$/);
  });
  it('rzadkość rośnie z rangą w zakresie 1–5', () => {
    expect(artistCardRarity('void')).toBe(1);
    expect(artistCardRarity('legend')).toBe(5);
  });
  it('nieznany styl → atelier', () => {
    expect(readArtistCardStyle('x')).toBe('atelier');
  });
});
