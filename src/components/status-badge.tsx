'use client';

import { useStatus } from '@/components/status-provider';
import { STATUS_COLORS, statusLabel } from '@/lib/status';

export function StatusBadge() {
  const { status, hydrated } = useStatus();
  const color = STATUS_COLORS[status];
  const label = statusLabel(status);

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
        STATUS:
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
