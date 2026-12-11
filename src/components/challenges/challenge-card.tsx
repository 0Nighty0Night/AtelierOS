'use client';

import Link from 'next/link';
import { ArrowUpRight, Flame } from 'lucide-react';
import { currentStreak } from '@/lib/challenges';
import type { ChallengeSummary } from '@/lib/challenges';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

interface ChallengeCardProps {
  challenge: ChallengeSummary;
}

/**
 * Karta wyzwania na liście (`/challenges`).
 *
 * Tytuł i opis są kluczami dynamicznymi (`challenge.<slug>.title` /
 * `challenge.<slug>.description`) — zgodnie z regułą „kluczy dynamicznych"
 * z CLAUDE.md. `translate()` ma fallback „klucz jako tekst", więc brak
 * tłumaczenia jest debugowalny, a nie rzuca wyjątkiem.
 */
export function ChallengeCard({ challenge }: ChallengeCardProps) {
  const { t } = useI18n();

  const done = challenge.doneDays.length;
  const percent =
    challenge.days > 0 ? Math.round((done / challenge.days) * 100) : 0;
  const streak = currentStreak(challenge.doneDays);

  const title = t(`challenge.${challenge.slug}.title` as TranslationKey);
  const description = t(
    `challenge.${challenge.slug}.description` as TranslationKey
  );

  return (
    <Link
      href={`/challenges/${challenge.id}`}
      className="card-atelier group block space-y-4 p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="eyebrow">
            {t('challenge.daysCount', { done, total: challenge.days })}
          </p>
          <h2 className="font-serif text-2xl leading-tight text-ink">
            {title}
          </h2>
          <p className="text-sm leading-relaxed text-ink-muted">
            {description}
          </p>
        </div>
        <ArrowUpRight
          size={16}
          className="shrink-0 text-ink-muted transition group-hover:text-primary"
        />
      </div>

      <div className="space-y-2">
        <div className="h-1 w-full overflow-hidden rounded-full bg-line/60">
          <div
            className="h-full rounded-full transition-all"
            style={{
              width: `${percent}%`,
              background:
                'linear-gradient(90deg, var(--c-primary), var(--c-accent))',
            }}
          />
        </div>
        <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
          <span>{percent}%</span>
          {streak > 0 && (
            <span className="inline-flex items-center gap-1">
              <Flame size={11} strokeWidth={2} />
              {t('challenge.streak')} {streak}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
