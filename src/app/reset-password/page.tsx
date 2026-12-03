'use client';

import { useEffect } from 'react';
import { useI18n } from '@/lib/i18n/context';

/**
 * Trasa zgodności dla starych maili resetu hasła.
 *
 * Historycznie link w mailu prowadził do `/reset-password?token_hash=…`.
 * Cały flow obsługuje teraz `/forgot-password` — ten plik tylko przekazuje
 * parametry i robi twarde `window.location.replace`.
 *
 * Dlaczego `window.location.replace`, a nie `router.replace`:
 *  - działa nawet jeśli SPA router jeszcze się hydratuje,
 *  - działa gdy `useEffect` odpala się przed ukończeniem initializacji
 *    RouteHandlerów Next,
 *  - nie zostawia poprzedniej trasy w historii (użytkownik nie „wpadnie"
 *    z powrotem na ten przekierowujący ekran przyciskiem Back).
 */
export default function ResetPasswordRedirectPage() {
  const { t } = useI18n();

  useEffect(() => {
    const search = window.location.search || '';
    window.location.replace(`/forgot-password${search}`);
  }, []);

  return (
    <div className="mx-auto max-w-md py-12 text-center text-sm text-ink-muted">
      {t('auth.resetVerifying')}
    </div>
  );
}
