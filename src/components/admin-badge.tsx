'use client';

import { ShieldCheck, ShieldX } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';

/**
 * Odznaki moderacji. Renderowane wszędzie tam, gdzie pokazujemy drugą osobę
 * (autor posta, komentarz, karta profilu, panel admina).
 *
 * `size`:
 *  - `xs` — listy, komentarze, karty postów (drobna pigułka przy nicku)
 *  - `sm` — nagłówek profilu (obok dużego tytułu `h1`)
 *
 * Kolor:
 *  - Admin — `primary` (spójny z akcentem aplikacji)
 *  - Banned — `accent` (czerwień / ostrzeżenie)
 */

type Size = 'xs' | 'sm';

const PADDING: Record<Size, string> = {
  xs: 'px-1.5 py-0.5 text-[9px] gap-0.5',
  sm: 'px-2 py-0.5 text-[10px] gap-1',
};

const ICON_SIZE: Record<Size, number> = { xs: 9, sm: 10 };

export function AdminBadge({ size = 'xs' }: { size?: Size }) {
  const { t } = useI18n();
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border border-primary/40 bg-primary/15 font-mono uppercase tracking-[0.15em] text-primary ${PADDING[size]}`}
      title={t('badge.admin')}
    >
      <ShieldCheck size={ICON_SIZE[size]} strokeWidth={2.5} />
      {t('badge.admin')}
    </span>
  );
}

export function BannedBadge({ size = 'xs' }: { size?: Size }) {
  const { t } = useI18n();
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border border-accent/40 bg-accent/15 font-mono uppercase tracking-[0.15em] text-accent ${PADDING[size]}`}
      title={t('badge.banned')}
    >
      <ShieldX size={ICON_SIZE[size]} strokeWidth={2.5} />
      {t('badge.banned')}
    </span>
  );
}
