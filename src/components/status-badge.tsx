'use client';

import { useStatus } from '@/components/status-provider';
import { useI18n } from '@/lib/i18n/context';
import { STATUS_COLORS } from '@/lib/status';
import type { MentorStatus } from '@/lib/status';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

const STATUS_LABEL_KEY: Record<MentorStatus, TranslationKey> = {
  online: 'status.online',
  standby: 'status.standby',
  offline: 'status.offline',
};

export function StatusBadge() {
  const { status, hydrated } = useStatus();
  const { t } = useI18n();
  const color = STATUS_COLORS[status];
  const label = t(STATUS_LABEL_KEY[status]);

  return (
    /*
     * Wariant responsywny w jednym komponencie:
     *   • < sm  — bez prefiksu „STATUS:", ciaśniejsze paddingi, mniejszy
     *             `tracking` etykiety. Sam status dnia zostaje widoczny,
     *             bo to element charakterystyczny aplikacji, ale zajmuje
     *             ~67 px zamiast ~110 px.
     *   • ≥ sm  — dotychczasowa, pełna forma.
     * Dzięki temu `nav.tsx` nie musi już ukrywać badge'a na telefonie.
     */
    <div className="flex shrink-0 items-center gap-1.5 rounded-full border border-line/60 bg-surface/60 px-2 py-0.5 backdrop-blur-sm sm:gap-2 sm:px-2.5 sm:py-1">
      <span
        className="h-2 w-2 shrink-0 rounded-full"
        style={{
          background: color,
          boxShadow: `0 0 8px ${color}`,
          animation: status === 'online' ? 'statusPulse 2s infinite' : 'none',
        }}
      />
      <span className="hidden font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted sm:inline">
        {t('status.prefix')}
      </span>
      <span
        className="whitespace-nowrap font-mono text-[9px] uppercase tracking-[0.12em] sm:text-[10px] sm:tracking-[0.2em]"
        style={{ color }}
      >
        {hydrated ? label : '…'}
      </span>
    </div>
  );
}
