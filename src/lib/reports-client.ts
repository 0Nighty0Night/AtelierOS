'use client';

/**
 * Klient zgłoszeń treści (PR-S2).
 *
 * Wpis „Zgłoś" w menu `PostCard` woła `submitReport(post.id)`. Funkcja
 * wysyła żądanie do `POST /api/reports` i zwraca znormalizowany wynik —
 * `{ ok: true }` przy sukcesie, `{ ok: false, error }` przy każdej innej
 * sytuacji (400 / 401 / 403 / 429 / 500 / brak sieci / brak endpointu).
 *
 * DLACZEGO NIE RZUCA
 * ------------------
 * `PostCard` używa wyniku do ustawienia lokalnego `reportStatus`:
 *
 *   const result = await submitReport(post.id);
 *   if (result.ok) flashReportStatus('sent');
 *   else flashReportStatus('error');
 *
 * Gdyby funkcja rzucała, `PostCard` potrzebowałby `try/catch` wokół
 * akcji z menu — a to zaciemnia logikę UI dla zdarzenia, które nie jest
 * wyjątkiem, tylko zwykłym „nie udało się". `ok: false` jest czytelniejsze
 * i mniej inwazyjne niż wyjątek.
 *
 * Graceful degradation: jeśli `/api/reports` nie istnieje (endpoint nie
 * został wdrożony albo migracja 0024 nie została uruchomiona), `fetch`
 * dostanie 404, funkcja zwróci `ok: false`, a `PostCard` pokaże
 * `postCard.reportError` zamiast wywalić aplikację. To celowe — zgłoszenie
 * to funkcja pomocnicza, nie ścieżka krytyczna.
 */

export interface SubmitReportResult {
  ok: boolean;
  /** Surowy powód niepowodzenia — do debugowania, nie do UI. */
  error?: string;
}

export async function submitReport(
  postId: string
): Promise<SubmitReportResult> {
  const id = (postId ?? '').trim();
  if (!id) return { ok: false, error: 'missing-post-id' };

  try {
    const res = await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ postId: id }),
    });

    if (!res.ok) {
      // Endpoint zwraca spójne komunikaty po polsku w `{ error }`
      // (patrz `src/lib/api-errors.ts`) — jeżeli ciało nie jest JSON-em
      // (np. 404 z Next.js bez handlera), łapiemy HTTP status.
      const payload = (await res.json().catch(() => null)) as {
        error?: string;
      } | null;
      return {
        ok: false,
        error: payload?.error ?? `HTTP ${res.status}`,
      };
    }

    // 200/201 — sukces. Nie parsujemy odpowiedzi, bo `PostCard` i tak
    // nie korzysta z jej treści (potrzebuje tylko bitu „udało się”).
    return { ok: true };
  } catch (e) {
    // Network error / abort / mixed-content — traktujemy jak porażkę.
    return {
      ok: false,
      error: e instanceof Error ? e.message : 'network-error',
    };
  }
}
