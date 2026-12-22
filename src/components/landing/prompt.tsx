'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Pencil } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { dailyPrompt, dayNumber } from '@/lib/daily-prompt';

export function LandingPrompt() {
  const { t, language } = useI18n();
  const [day, setDay] = useState<number>();
  useEffect(() => {
    const refresh = () => setDay(dayNumber(new Date()));
    refresh();
    const id = setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    return () => {
      clearInterval(id);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  const prompt =
    day === undefined ? null : dailyPrompt(new Date(day * 86400000), language);
  return (
    <nav
      aria-label={t('lpx.promptTag')}
      className="flex flex-wrap items-center justify-between gap-x-4 border-y border-line bg-surface/60 px-3 sm:px-5"
    >
      <Link
        href="/today"
        prefetch={false}
        className="group flex min-h-14 flex-1 flex-wrap items-center gap-x-2 text-sm font-medium text-ink"
      >
        <Pencil aria-hidden size={16} className="text-accent" />
        <span className="whitespace-nowrap group-hover:underline">
          {t('lpx.promptTag')}
        </span>
        <span className="order-last w-full pb-2 font-serif text-lg italic md:order-none md:ml-2 md:w-auto md:border-l md:border-line md:pb-0 md:pl-4 md:text-xl">
          {prompt?.subject}
        </span>
        <ArrowRight
          aria-hidden
          size={16}
          className="transition-transform motion-safe:group-hover:translate-x-1"
        />
      </Link>
      <Link
        href="/today#history"
        prefetch={false}
        className="inline-flex min-h-11 items-center text-sm text-ink underline underline-offset-4 decoration-accent"
      >
        {t('today.archive')}
      </Link>
    </nav>
  );
}
