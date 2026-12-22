'use client';

import { Coffee } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';

/**
 * Public BMC page for the project. Matches the slug from the official BMC
 * widget (`PeizuriArt`).
 */
const BMC_SLUG = 'PeizuriArt';
const BMC_URL = `https://www.buymeacoffee.com/${BMC_SLUG}`;

/**
 * Support link in the Buy Me a Coffee colours. Drawn locally, so the visitor's
 * address reaches that service only after a click.
 */
export function BuyMeACoffee({ className }: { className?: string }) {
  const { t } = useI18n();
  const label = t('support.button');

  return (
    <a
      href={BMC_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={[
        'inline-flex h-10 items-center gap-2 rounded-lg border border-black bg-[#FFDD00] px-4 text-sm font-medium text-black transition hover:opacity-90',
        className ?? '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Coffee size={16} strokeWidth={1.75} /> {label}
    </a>
  );
}
