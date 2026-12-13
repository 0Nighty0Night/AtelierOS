'use client';

import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';

/** Plan §15 #10: jawna informacja w stopce wariantu Community. */
export function AiFreeNote() {
  const { t } = useI18n();
  const { workspaceMode } = useSession();
  if (workspaceMode !== 'community') return null;
  return (
    <p className="mt-3 text-center font-mono text-[9px] uppercase tracking-[0.24em] text-ink-muted/60">
      {t('critique.aiFree')}
    </p>
  );
}
