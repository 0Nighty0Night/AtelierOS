/**
 * A drawing made without an account. It lives only in this browser until the
 * person signs in and chooses to save it to their gallery.
 */
export const GUEST_SKETCH_KEY = 'atelier-os:guest-sketch';

export interface GuestSketch {
  dataUrl: string;
  /** Prompt date, YYYY-MM-DD */
  date: string;
  subject: string;
}

export function loadGuestSketch(): GuestSketch | null {
  try {
    const raw = window.localStorage.getItem(GUEST_SKETCH_KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<GuestSketch>;
    return typeof v.dataUrl === 'string' &&
      v.dataUrl.startsWith('data:image/') &&
      typeof v.date === 'string' &&
      typeof v.subject === 'string'
      ? { dataUrl: v.dataUrl, date: v.date, subject: v.subject }
      : null;
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses to store it (private mode, quota). */
export function storeGuestSketch(sketch: GuestSketch): boolean {
  try {
    window.localStorage.setItem(GUEST_SKETCH_KEY, JSON.stringify(sketch));
    return true;
  } catch {
    return false;
  }
}

export function clearGuestSketch(): void {
  try {
    window.localStorage.removeItem(GUEST_SKETCH_KEY);
  } catch {
    /* storage unavailable: nothing to clear */
  }
}
