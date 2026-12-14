'use client';

import { DayCinema } from '@/components/day-cinema';

/** Włączenie dnia — scena kinowa w `day-cinema.tsx`. */
export function ActivationAnimation({ onComplete }: { onComplete: () => void }) {
  return <DayCinema mode="on" onComplete={onComplete} />;
}
