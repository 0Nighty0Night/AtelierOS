import { describe, expect, it } from 'vitest';
import { cropRect, rotatedSize } from './crop';

describe('cropRect', () => {
  it('bez proporcji zwraca cały obraz', () => {
    expect(cropRect(1200, 800, null)).toEqual({ x: 0, y: 0, w: 1200, h: 800 });
  });

  it('kwadrat z poziomego zdjęcia jest wyśrodkowany', () => {
    expect(cropRect(1200, 800, 1)).toEqual({ x: 200, y: 0, w: 800, h: 800 });
  });

  it('4:5 z pionowego zdjęcia ucina górę i dół', () => {
    expect(cropRect(800, 1600, 4 / 5)).toEqual({ x: 0, y: 300, w: 800, h: 1000 });
  });

  it('focus przesuwa kadr do krawędzi i jest przycinany do 0–1', () => {
    expect(cropRect(1200, 800, 1, 0).x).toBe(0);
    expect(cropRect(1200, 800, 1, 1).x).toBe(400);
    expect(cropRect(1200, 800, 1, 7).x).toBe(400);
  });
});

describe('rotatedSize', () => {
  it('zamienia osie przy 90° i 270°', () => {
    expect(rotatedSize(1200, 800, 90)).toEqual({ w: 800, h: 1200 });
    expect(rotatedSize(1200, 800, 180)).toEqual({ w: 1200, h: 800 });
    expect(rotatedSize(1200, 800, 270)).toEqual({ w: 800, h: 1200 });
  });
});
