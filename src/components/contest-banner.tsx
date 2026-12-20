'use client';
import Link from 'next/link';
import { ArrowUpRight, Award } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useI18n } from '@/lib/i18n/context';
import type { ContestSummary } from '@/lib/contests';
import { loadFeaturedContest } from '@/lib/contests-client';

export function ContestBanner() {
  const { language, t } = useI18n();
  const [item, setItem] = useState<ContestSummary | null>(null);
  useEffect(() => {
    let active = true;
    loadFeaturedContest().then(({ data }) => {
      if (active && data?.contest && data.contest.phase !== 'draft')
        setItem(data.contest);
    });
    return () => {
      active = false;
    };
  }, []);
  if (!item) return null;
  return (
    <Link
      href={'/contests/' + item.slug}
      className="mb-5 flex items-center gap-4 border-y border-primary bg-surface px-4 py-3 text-ink hover:bg-primary/10"
    >
      <Award aria-hidden className="shrink-0 text-primary" size={32} />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
        <span className="block font-mono text-xs uppercase tracking-wider">
          {language === 'pl' ? 'Konkurs' : 'Contest'} ·{' '}
          {t(`contests.phase.${item.phase}`)}
        </span>
        <strong className="font-serif text-2xl">{item.title}</strong>{' '}
        {item.tagline && (
          <span className="inline-block text-sm">{item.tagline}</span>
        )}
      </span>
      <ArrowUpRight aria-hidden className="shrink-0" />
    </Link>
  );
}
