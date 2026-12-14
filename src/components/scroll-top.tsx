'use client';

import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';

/** Przycisk „na górę” — pojawia się po przewinięciu strony o ponad ekran. */
export function ScrollTop() {
  const { t } = useI18n();
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > window.innerHeight);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <button
      type="button"
      aria-label={t('common.scrollTop')}
      title={t('common.scrollTop')}
      tabIndex={show ? 0 : -1}
      data-show={show ? 'true' : 'false'}
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      className="scroll-top ink-shadow"
    >
      <ArrowUp size={16} strokeWidth={2} />
    </button>
  );
}
