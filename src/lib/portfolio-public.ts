/** Czyszczenie danych profilu przed pokazaniem ich gościom (portfolio publiczne). */

export function safeWebsite(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url.trim());
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Uchwyt do Instagrama/ArtStation: tylko znaki dozwolone w nazwach, bez „@”. */
export function safeHandle(h: string | null | undefined): string | null {
  const v = (h ?? '').trim().replace(/^@/, '');
  return /^[A-Za-z0-9._-]{1,40}$/.test(v) ? v : null;
}
