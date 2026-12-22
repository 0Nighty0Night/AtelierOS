'use client';

import Link from 'next/link';
import { Flag } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';

/** Opens the notice form with the address of the reported page filled in. */
export function ReportLink({ path, className = '' }: { path: string; className?: string }) {
  const { t } = useI18n();
  return (
    <Link
      href={`/contact?kind=content&url=${encodeURIComponent(path)}`}
      className={`inline-flex items-center gap-1.5 text-xs text-ink-muted transition hover:text-ink ${className}`}
    >
      <Flag size={12} strokeWidth={1.75} /> {t('contact.report')}
    </Link>
  );
}
