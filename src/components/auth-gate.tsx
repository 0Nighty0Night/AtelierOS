'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';

const PUBLIC_PREFIXES = ['/login', '/register', '/auth'];

export function AuthGate({ children }: { children: React.ReactNode }) {
  const { user, loading } = useSession();
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();

  const isPublic =
    !!pathname && PUBLIC_PREFIXES.some((p) => pathname.startsWith(p));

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
