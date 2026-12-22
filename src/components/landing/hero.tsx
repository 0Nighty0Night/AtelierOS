'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n/context';
import { dailyPrompt, dayNumber } from '@/lib/daily-prompt';

export function LandingHero() {
  const { t, language } = useI18n();
  // Read on the client, so a cached page never shows yesterday's prompt.
  const [day, setDay] = useState<number>();
  useEffect(() => setDay(dayNumber(new Date())), []);
  const subject =
    day === undefined
      ? '\u00a0'
      : dailyPrompt(new Date(day * 86400000), language).subject;
  return (
    <section className="grid items-center gap-x-8 gap-y-6 pt-3 sm:pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <div className="lp-rise md:self-end">
        <p className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[.18em] text-ink">
          <span aria-hidden className="h-px w-9 bg-accent" />
          {t('lph.label')}
        </p>
        <h1 className="mt-5 font-serif text-[clamp(2.75rem,10vw,5.25rem)] font-medium leading-[.94] tracking-[-.045em] text-ink md:text-[clamp(2.75rem,4.4vw,3.75rem)]">
          {t('lph.title')}{' '}
          <em className="block text-accent">{t('lph.next')}</em>
        </h1>
      </div>
      <div className="md:self-start">
        <p className="max-w-[38ch] text-base leading-relaxed text-pretty text-ink/85 lg:text-lg">
          {t('lph.intro')}
        </p>
        <p className="mt-5 flex flex-wrap items-baseline gap-x-2 text-ink">
          <span className="text-sm">{t('lpx.promptTag')}:</span>
          <em className="font-serif text-xl">{subject}</em>
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
          <Link
            href="/sketch"
            className="inline-flex items-center gap-3 rounded-full bg-ink px-5 py-3.5 text-sm font-medium text-canvas transition-opacity hover:opacity-85"
          >
            {t('sketch.now')} <ArrowRight size={16} aria-hidden />
          </Link>
          <Link
            href="/today"
            className="py-3 text-sm text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-current"
          >
            {t('landing.tryToday')}
          </Link>
          <Link
            href="/showcase"
            className="py-3 text-sm text-ink underline decoration-ink/40 underline-offset-4 hover:decoration-current"
          >
            {t('landing.browseShowcase')}
          </Link>
        </div>
        <p className="mt-3 text-xs text-ink/75">{t('sketch.nowHint')} · {t('lph.free')}</p>
      </div>
      <figure className="mx-auto w-full max-w-72 md:mx-0 md:max-w-[26rem] md:justify-self-end md:col-start-2 md:row-span-2 md:row-start-1">
        {/* Public domain: https://commons.wikimedia.org/wiki/File:Vincent_van_Gogh,_Self-portrait,_1887_(Google_Arts_%26_Culture).jpg */}
        <Image
          src="/landing/van-gogh-1887.webp"
          width={1100}
          height={1390}
          sizes="(max-width: 767px) 288px, (max-width: 880px) 46vw, 416px"
          alt={t('lph.alt')}
          className="h-auto w-full"
        />
        <figcaption className="mt-3 flex items-center justify-between gap-3 text-ink">
          <span className="font-serif text-base leading-tight italic sm:text-lg">{t('lph.study')}</span>
          <svg aria-hidden viewBox="0 0 124 22" className="w-20 shrink-0 sm:w-24">
            {['#1d3039', '#577673', '#c5b88b', '#bb763b', '#854327'].map(
              (color, i) => (
                <path
                  key={color}
                  fill={color}
                  transform={`translate(${i * 25} 1) rotate(${i * 3 - 7} 11 10)`}
                  d="M1 7 19 1l-2 2 5-1-2 3 2 4-2 1 1 5-18 5 2-2-4 1 1-3-1-5 3-2-3 1Z"
                />
              )
            )}
          </svg>
        </figcaption>
      </figure>
    </section>
  );
}
