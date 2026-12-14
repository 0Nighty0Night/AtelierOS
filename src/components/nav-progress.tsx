'use client';

import { useEffect, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Cienki pasek postępu u góry: startuje po kliknięciu wewnętrznego linku,
 * a kończy się, gdy zmieni się ścieżka (albo po 8 s, żeby nie wisiał).
 */
export function NavProgress() {
  const pathname = usePathname();
  const [state, setState] = useState<'idle' | 'loading' | 'done'>('idle');
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as Element | null)?.closest('a');
      if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
      const url = new URL(a.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      timers.current.forEach(clearTimeout);
      setState('loading');
      timers.current = [window.setTimeout(() => setState('idle'), 8000)];
    };
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, []);

  useEffect(() => {
    // Zmiana ścieżki = nawigacja skończona: domykamy pasek i gasimy.
    timers.current.forEach(clearTimeout);
    setState((s) => (s === 'loading' ? 'done' : s));
    const t = window.setTimeout(() => setState('idle'), 450);
    timers.current = [t];
    return () => clearTimeout(t);
  }, [pathname]);

  if (state === 'idle') return null;
  return <div aria-hidden className="nav-progress" data-state={state} />;
}
