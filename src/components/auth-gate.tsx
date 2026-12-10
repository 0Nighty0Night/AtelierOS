'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';

// UWAGA: ta lista MUSI być zsynchronizowana z `isPublic` w
// src/lib/supabase/middleware.ts. Jeśli dodajesz tu nową ścieżkę, dodaj
// ją też tam — inaczej middleware zablokuje stronę po stronie serwera
// i użytkownik nigdy nie zobaczy tego, co `AuthGate` by przepuścił.
//
// `/privacy` i `/terms` — publiczne (RODO): użytkownik musi móc przeczytać
// dokumenty przed rejestracją, także bez konta.
const PUBLIC_PREFIXES = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/terms',
  '/auth',
];

// Ścieżki publiczne, które MUSZĄ być dopasowane dokładnie (`===`), a nie
// prefiksem. `/` jako prefiks `startsWith('/')` pasuje do KAŻDEJ ścieżki
// aplikacji, więc dopisanie go do `PUBLIC_PREFIXES` odblokowałoby cały
// panel. Tu chodzi wyłącznie o redakcyjny landing pod `/`.
//
// Reguła musi być identyczna w `src/lib/supabase/middleware.ts`.
const PUBLIC_EXACT = ['/'];

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useSession();
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();

  const isPublic =
    !!pathname &&
    (PUBLIC_EXACT.includes(pathname) ||
      PUBLIC_PREFIXES.some((p) => pathname.startsWith(p)));

  useEffect(() => {
    if (loading) return;
    if (isPublic) return;
    if (user) return;
    const next = pathname ?? '/';
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [user, loading, isPublic, pathname, router]);

  if (isPublic) return <>{children}</>;
  if (loading) {
    return (
      <div className="flex h-[60vh] items-center justify-center text-sm text-ink-muted">
        {t('authGate.loading')}
      </div>
    );
  }
  if (!user) return null;

  return <>{children}</>;
}
