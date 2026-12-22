'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { loadGuestSketch } from '@/lib/guest-sketch';

/** After sign-in, points back to a drawing made as a guest that is not saved yet. */
export function GuestSketchReminder() {
  const { user } = useSession();
  const { t } = useI18n();
  const pathname = usePathname();
  const [waiting, setWaiting] = useState(false);

  useEffect(() => {
    setWaiting(Boolean(user) && pathname !== '/sketch' && loadGuestSketch() !== null);
  }, [user, pathname]);

  if (!waiting) return null;
  return (
    <p className="mb-4 rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink">
      {t('sketch.waiting')}{' '}
      <Link href="/sketch" className="font-medium underline underline-offset-4">
        {t('sketch.waitingCta')}
      </Link>
    </p>
  );
}
