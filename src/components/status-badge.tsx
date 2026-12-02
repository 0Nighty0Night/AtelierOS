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
    <div className="flex items-center gap-2 rounded-full border border-line/60 bg-surface/60 px-2.5 py-1 backdrop-blur-sm">
      <span
        className="h-2 w-2 rounded-full"
        style={{
          background: color,
          boxShadow: `0 0 8px ${color}`,
          animation: status === 'online' ? 'statusPulse 2s infinite' : 'none',
        }}
      />
      <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
        {t('status.prefix')}
      </span>
      <span
        className="font-mono text-[10px] uppercase tracking-[0.2em]"
        style={{ color }}
      >
        {hydrated ? label : '…'}
      </span>
    </div>
  );
}
