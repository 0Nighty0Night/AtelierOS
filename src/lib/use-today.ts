'use client';

import { useEffect, useState } from 'react';
import { todayYmd } from './streak';

/** Today's local date; changes at midnight, also in a tab that slept through it. */
export function useToday(): string {
  const [today, setToday] = useState(todayYmd);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const check = () => {
      clearTimeout(timer);
      setToday(todayYmd());
      const next = new Date();
      next.setHours(24, 0, 1, 0);
      timer = setTimeout(check, next.getTime() - Date.now());
    };
    check();
    // Browsers delay timers in hidden tabs and sleeping devices.
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, []);

  return today;
}
