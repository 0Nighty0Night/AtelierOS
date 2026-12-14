'use client';

import { DayCinema } from '@/components/day-cinema';

/** Włączenie dnia — scena kinowa w `day-cinema.tsx`. */
export function DeactivationAnimation({ onComplete }: { onComplete: () => void }) {
  return <DayCinema mode="off" onComplete={onComplete} />;
}
