'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';

export function LandingFinalCta() {
  const { t } = useI18n();
  return (
    <section className="relative isolate overflow-hidden bg-ink px-6 py-12 text-canvas sm:p-14">
      <svg
        aria-hidden
        className="absolute -right-10 -bottom-12 -z-10 w-[55%] opacity-20 sm:opacity-50"
        viewBox="0 0 440 380"
        fill="none"
        stroke="var(--c-accent)"
        strokeLinecap="round"
      >
        <path
          strokeWidth="17"
          d="M33 282Q411 -21 332 95T133 323Q101 375 392 161L263 349 450 249"
        />
        <path
          strokeWidth="3"
          d="M6 281Q405 -42 335 80T119 332Q99 392 408 147L244 370 440 240M70 271L317 92Q342 73 250 186L138 314Q255 270 396 149"
        />
      </svg>
      <h2 className="font-serif text-5xl leading-none tracking-tight text-balance italic sm:text-7xl">
        {t('lph.close')}
      </h2>
      <p className="mt-4 max-w-md text-pretty leading-relaxed">
        {t('lph.invite')}
      </p>
      <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-2">
        <Link
          href="/register"
          className="inline-flex items-center gap-3 rounded-full bg-canvas px-5 py-3.5 text-sm font-medium text-ink hover:opacity-85"
        >
          {t('landing.start')} <ArrowRight size={16} aria-hidden />
        </Link>
        <Link
          href="/login"
          className="py-3 text-sm underline underline-offset-4"
        >
          {t('landing.login')}
        </Link>
      </div>
    </section>
  );
}
