/**
 * Kadrowanie zdjęcia przed wysłaniem (backlog #41) — czysta geometria,
 * testowana w vitest. Rysowanie i obrót robi `ImageEditor`.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Proporcje kadru (szer./wys.); `null` = cały obraz bez przycinania. */
export const CROP_ASPECTS = {
  free: null,
  square: 1,
  portrait: 4 / 5,
} as const;
export type CropAspect = keyof typeof CROP_ASPECTS;

/**
 * Największy prostokąt o proporcji `aspect` mieszczący się w obrazie
 * `w × h`. `focusX` / `focusY` (0–1) przesuwają kadr wzdłuż wolnej osi:
 * 0 = przy lewej/górnej krawędzi, 1 = przy prawej/dolnej.
 */
export function cropRect(
  w: number,
  h: number,
  aspect: number | null,
  focusX = 0.5,
  focusY = 0.5
): Rect {
  if (!aspect || w <= 0 || h <= 0) return { x: 0, y: 0, w, h };
  const clamp = (v: number) => Math.max(0, Math.min(1, v));
  let cw = w;
  let ch = Math.round(w / aspect);
  if (ch > h) {
    ch = h;
    cw = Math.round(h * aspect);
  }
  return {
    x: Math.round((w - cw) * clamp(focusX)),
    y: Math.round((h - ch) * clamp(focusY)),
    w: cw,
    h: ch,
  };
}

/** Wymiary po obrocie o wielokrotność 90°. */
export function rotatedSize(w: number, h: number, rotation: number) {
  return rotation % 180 === 0 ? { w, h } : { w: h, h: w };
}
