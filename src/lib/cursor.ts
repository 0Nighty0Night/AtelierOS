/** Kursor-ołówek (#28): domyślnie wyłączony, tylko dla wskaźnika precyzyjnego (nie dotyk). */
export const PENCIL_CURSOR_KEY = 'atelier-os:pencil-cursor';
export const PENCIL_CURSOR_EVENT = 'atelier-os:pencil-cursor-change';

export function pencilCursorActive(opts: { enabled: boolean; coarsePointer: boolean }): boolean {
  return opts.enabled && !opts.coarsePointer;
}
