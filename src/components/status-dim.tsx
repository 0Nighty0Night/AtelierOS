'use client';

import { useStatus } from '@/components/status-provider';

export function StatusDim() {
  const { status, activated, hydrated } = useStatus();

  if (!hydrated || !activated || status === 'online') return null;

  const dim = status === 'offline' ? 0.55 : 0.22;
  const saturation = status === 'offline' ? 0.15 : 0.55;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[200] transition-all duration-700"
      style={{
        backgroundColor: `rgba(5, 4, 3, ${dim})`,
        backdropFilter: `saturate(${saturation})`,
        WebkitBackdropFilter: `saturate(${saturation})`,
      }}
    />
  );
}
