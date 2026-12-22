'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n/context';

/** Terms, privacy and contact: always reachable, also after signing in. */
export function LegalLinks() {
  const { t } = useI18n();
  return (
    <p className="flex flex-wrap gap-x-5 gap-y-2 border-t border-line pt-4 text-xs text-ink-muted">
      <Link href="/terms" className="hover:text-ink">
        {t('landing.terms')}
      </Link>
      <Link href="/privacy" className="hover:text-ink">
        {t('landing.privacy')}
      </Link>
      <Link href="/contact" className="hover:text-ink">
        {t('contact.link')}
      </Link>
    </p>
  );
}
