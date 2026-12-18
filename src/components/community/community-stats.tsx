'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, CalendarDays, Flame, Plus, Target } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer } from 'recharts';
import { StatBar } from '@/components/stat-bar';
import type { TranslationKey } from '@/lib/i18n';
import type { SkillKey } from '@/lib/types';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';
import { CommunityWorkCard } from '@/components/community/work-card';
import { mediumLabel } from '@/components/community/critique-preferences';
import { scoreColor } from '@/lib/score-color';
import { getRank, RANKS } from '@/lib/ranks';
import { dateToYmd, getStreakStatus, streakFromDays } from '@/lib/streak';
import { loadProfile } from '@/lib/profile-client';
import { loadFriendsOverview } from '@/lib/social-client';
import { fetchWorks } from '@/lib/community-works-client';
import {
  formatAverage,
  scoreEntries,
  RUBRIC,
  type CommunityScores,
  type CommunityWork,
} from '@/lib/community-works';

interface AuthorScores extends CommunityScores {
  works_rated: number;
  ratings_received: number;
}

interface MediumRow {
  medium: string;
  works_rated: number;
  total_avg: number;
}

/**
 * Statystyki wariantu Community (plan PR-W9): średnie autora (reguła ważenia
 * w widoku `community_author_scores`), twój tydzień, wkład w krytykę innych
 * i średnie mediów we wspólnocie. Wszystkie liczby liczy baza.
 */
export function CommunityStats() {
  const { t, language } = useI18n();
  const { user } = useSession();
  const [author, setAuthor] = useState<AuthorScores | null>(null);
  const [weekAvg, setWeekAvg] = useState<number | null>(null);
  const [given, setGiven] = useState({ ratings: 0, critiques: 0 });
  const [media, setMedia] = useState<MediumRow[]>([]);
  const [works, setWorks] = useState<CommunityWork[]>([]);
  const [sharedCount, setSharedCount] = useState(0);
  const [activeDays, setActiveDays] = useState<string[]>([]);
  const [createdAt, setCreatedAt] = useState<string | null>(null);
  const [friendsCount, setFriendsCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();

    supabase.from('community_author_scores').select('*').eq('user_id', user.id).maybeSingle()
      .then(({ data }) => setAuthor((data as AuthorScores) ?? null));
    supabase.from('community_work_scores').select('total_avg')
      .eq('user_id', user.id).gte('created_at', since).gt('rater_count', 0)
      .then(({ data }) => {
        const vals = (data ?? []).map((r) => Number(r.total_avg));
        setWeekAvg(vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null);
      });
    Promise.all([
      supabase.from('community_ratings').select('work_id', { count: 'exact', head: true }).eq('rater_id', user.id),
      supabase.from('community_ratings').select('work_id', { count: 'exact', head: true }).eq('rater_id', user.id)
        .or('strengths.not.is.null,to_consider.not.is.null'),
    ]).then(([r, c]) => setGiven({ ratings: r.count ?? 0, critiques: c.count ?? 0 }));
    supabase.from('community_medium_scores').select('*').order('total_avg', { ascending: false }).limit(8)
      .then(({ data }) => setMedia((data as MediumRow[]) ?? []));
    supabase.from('community_works').select('id', { count: 'exact', head: true }).eq('user_id', user.id)
      .then(({ count }) => setSharedCount(count ?? 0));
    // Seria Community: dni, w których oceniłeś cudzą pracę albo coś udostępniłeś.
    Promise.all([
      supabase.from('community_ratings').select('created_at').eq('rater_id', user.id).order('created_at', { ascending: false }).limit(200),
      supabase.from('community_works').select('created_at').eq('user_id', user.id).order('created_at', { ascending: false }).limit(200),
    ]).then(([r, w]) => {
      const rows = [...(r.data ?? []), ...(w.data ?? [])] as { created_at: string }[];
      setActiveDays(rows.map((x) => dateToYmd(new Date(x.created_at))));
    });
    loadProfile().then((p) => setCreatedAt(p?.created_at ?? null));
    loadFriendsOverview().then((o) => setFriendsCount(o.friends.length)).catch(() => {});
    fetchWorks({ userId: user.id }).then((r) => setWorks(r.works.slice(0, 6))).catch(() => {});
  }, [user]);

  const bars = scoreEntries(author);
  const skills = RUBRIC.map((key) => ({ key, value: Math.round((bars.find((b) => b.key === key)?.value ?? 0) * 10) }));
  const avg = Math.round((author?.total_avg ?? 0) * 10);
  const rank = getRank(avg);
  const nextRank = RANKS.find((r) => r.min > rank.max) ?? null;
  const rankProgress =
    nextRank && nextRank.min > rank.min
      ? Math.min(100, Math.max(0, ((avg - rank.min) / (nextRank.min - rank.min)) * 100))
      : 100;
  const weekDelta = author && weekAvg !== null ? Math.round((weekAvg - Number(author.total_avg)) * 10) : null;
  const streak = streakFromDays(activeDays);
  const streakStatus = getStreakStatus(streak);
  const streakColor = streakStatus === 'active' ? 'var(--c-primary)' : streakStatus === 'risk' ? 'var(--c-accent)' : 'var(--c-ink-muted)';
  const streakLabel = t(
    ({ active: 'stats.streakActive', risk: 'stats.streakRisk', broken: 'stats.streakBroken', empty: 'stats.streakStart' } as const)[streakStatus]
  );
  const daysSinceStart = createdAt
    ? // eslint-disable-next-line react-hooks/purity -- licznik dni; dokładność do dnia
      Math.max(0, Math.floor((Date.now() - new Date(createdAt).getTime()) / 86400000))
    : 0;
  const sortedSkills = bars.length ? [...skills].sort((a, b) => a.value - b.value) : [];
  const weakest = sortedSkills[0];
  const strongest = sortedSkills[sortedSkills.length - 1];
  const cardCls = 'rounded-3xl border border-line bg-surface/70 p-4 sm:p-5 backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2/60';
  const capCls = 'flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted';
  const row = (label: string, value: number | string) => (
    <li className="flex items-center justify-between gap-2">
      <span className="truncate text-ink-muted">{label}</span>
      <span className="font-mono font-semibold text-ink">{value}</span>
    </li>
  );
  const focus = (label: string, s: { key: SkillKey; value: number }, color: string, body: string, cta?: boolean) => (
    <article className="card-atelier flex flex-col gap-2 p-5">
      <span className="plate-label">{label}</span>
      <p className="mt-1 font-serif text-2xl leading-tight text-ink">{t(`skill.${s.key}` as TranslationKey)}</p>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="font-serif text-3xl font-medium" style={{ color }}>{s.value}</span>
        <span className="font-mono text-xs text-ink-muted">/ 100</span>
      </div>
      <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-2">
        <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${s.value}%`, background: 'linear-gradient(90deg, var(--c-primary), var(--c-accent))' }} />
      </div>
      <p className="mt-3 text-sm leading-relaxed text-ink-muted">{body}</p>
      {cta && (
        <Link href="/critique" className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90">
          {t('communityStats.focusCta')}
        </Link>
      )}
    </article>
  );

  return (
    <div className="space-y-10">
      <header className="paper-section relative overflow-hidden rounded-3xl border border-line bg-surface/60 p-6 backdrop-blur-sm sm:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full opacity-25 blur-3xl" style={{ background: 'var(--c-primary)' }} />
        <div aria-hidden className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full opacity-20 blur-3xl" style={{ background: 'var(--c-accent)' }} />
        <div className="relative space-y-3">
        <p className="eyebrow">{t('stats.module')}</p>
        <h1 className="display-serif text-4xl text-ink sm:text-5xl">
          <SketchUnderline>{t('communityStats.title')}</SketchUnderline>
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-ink-muted">{t('communityStats.subtitle')}</p>
        <div className="flex flex-wrap gap-2 pt-1">
          <Link href="/critique/new" className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90">
            <Plus size={14} strokeWidth={2.25} />
            {t('critique.share')}
          </Link>
          <Link href="/critique" className="inline-flex items-center rounded-full border border-line px-4 py-2 text-sm text-ink transition hover:border-primary/40">
            {t('communityStats.goRate')}
          </Link>
          <Link href="/artist-card" className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm text-ink transition hover:bg-primary/15">
            <Award size={14} strokeWidth={1.75} />
            {t('nav.artistCard')}
          </Link>
        </div>
        </div>
      </header>

      <div className="flex justify-center">
        <Ornament className="w-40" />
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className={`${cardCls} col-span-2 sm:col-span-1`}>
          <div className={capCls}><Award size={14} strokeWidth={1.75} />{t('stats.rank')}</div>
          <div className="mt-2 font-serif text-2xl text-ink">{t(`rank.${rank.id}.name` as TranslationKey)}</div>
          <div className="mt-1 text-xs text-ink-muted">{t(`rank.${rank.id}.description` as TranslationKey)}</div>
          {nextRank ? (
            <>
              <div className="mt-3 flex items-baseline justify-between text-[10px] text-ink-muted">
                <span className="font-mono text-ink">{avg}</span>
                <span className="truncate pl-2">{t('stats.nextRank')}: {t(`rank.${nextRank.id}.name` as TranslationKey)} ({nextRank.min})</span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-2">
                <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${rankProgress}%`, background: 'linear-gradient(90deg, var(--c-primary), var(--c-accent))' }} />
              </div>
            </>
          ) : (
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">{t('stats.maxRank')}</p>
          )}
        </div>

        <div className={cardCls}>
          <div className={capCls}>
            <Target size={14} strokeWidth={1.75} />
            {t('communityStats.average')}
            {weekDelta !== null && (
              <span
                title={t('communityStats.avgDeltaTitle')}
                className={`ml-1 inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] leading-none ${weekDelta > 0 ? 'bg-emerald-500/15 text-emerald-500' : weekDelta < 0 ? 'bg-rose-500/15 text-rose-500' : 'bg-surface-2 text-ink-muted'}`}
              >
                {weekDelta > 0 ? '+' : ''}{weekDelta}
              </span>
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-4xl font-medium" style={{ background: 'linear-gradient(90deg, var(--c-primary), var(--c-accent))', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>
              {formatAverage(author?.total_avg, language)}
            </span>
            <span className="font-mono text-xs text-ink-muted">/ 10</span>
          </div>
          <p className="mt-2 text-[10px] uppercase tracking-[0.2em] text-ink-muted/70">
            {author ? t('communityStats.averageHint', { works: author.works_rated, n: author.ratings_received }) : t('communityStats.noScores')}
          </p>
        </div>

        <div className={cardCls}>
          <div className={capCls}><Flame size={14} strokeWidth={1.75} style={{ color: streakColor }} />{t('stats.streak')}</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-4xl font-medium text-ink">{streak.count}</span>
            <span className="font-mono text-xs text-ink-muted">{t('stats.days')}</span>
          </div>
          <div className="mt-1 text-xs" style={{ color: streakColor }}>{streakLabel}</div>
        </div>

        <div className={`${cardCls} col-span-2 sm:col-span-1`}>
          <div className={capCls}><CalendarDays size={14} strokeWidth={1.75} />{t('stats.journey')}</div>
          <ul className="mt-2 space-y-1 text-xs">
            {row(t('stats.daysSinceStart'), daysSinceStart)}
            {row(t('communityStats.shared'), sharedCount)}
            {row(t('communityStats.given'), given.ratings)}
            {row(t('stats.friendsCount'), friendsCount)}
          </ul>
        </div>
      </section>

      {weakest && strongest && (
        <section className="grid gap-3 sm:grid-cols-2">
          {focus(t('stats.focusWeakest'), weakest, 'var(--c-accent)', t('communityStats.focusWeakBody'), true)}
          {focus(t('stats.focusStrongest'), strongest, 'var(--c-primary)', t('communityStats.focusStrongBody'))}
        </section>
      )}

      {/* Ten sam układ co u Mentora (paski + radar), tylko źródłem są średnie ocen ludzi (1–10 → 0–100). */}
      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-ink">{t('communityStats.skillsTitle')}</h2>
            <div className="space-y-6">
              {skills.map((s) => (
                <StatBar key={s.key} label={t(`skill.${s.key}` as TranslationKey)} value={s.value} />
              ))}
            </div>
          </div>
          <div className="w-full" style={{ height: 340 }}>
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={skills.map((s) => ({ skill: t(`skill.${s.key}` as TranslationKey), value: s.value }))} outerRadius="65%">
                <PolarGrid stroke="var(--c-line)" />
                <PolarAngleAxis dataKey="skill" tick={{ fill: 'var(--c-ink-muted)', fontSize: 10 }} />
                <PolarRadiusAxis angle={90} domain={[0, 100]} tick={false} axisLine={false} />
                <Radar dataKey="value" stroke="var(--c-accent)" strokeWidth={2} fill="var(--c-primary)" fillOpacity={0.35} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>
        <div className="mt-6 border-t border-line/60 pt-4 space-y-1">
          {bars.length === 0 && <p className="text-sm text-ink-muted">{t('communityStats.skillsEmpty')}</p>}
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/70">{t('communityStats.weighting')}</p>
        </div>
      </section>

      <div className="grid gap-6">
        <section className="space-y-4 rounded-3xl border border-line bg-surface/70 p-6">
          <h2 className="font-serif text-2xl text-ink">{t('communityStats.mediaTitle')}</h2>
          {media.length > 0 ? (
            <ul className="space-y-2">
              {media.map((m) => (
                <li key={m.medium} className="space-y-0.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-ink-muted">
                      {mediumLabel(t, m.medium)}
                      <span className="ml-2 font-mono text-[10px] text-ink-muted/70">· {m.works_rated}</span>
                    </span>
                    <span className="font-mono text-ink">{formatAverage(m.total_avg, language)}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                    <div className="h-full rounded-full" style={{ width: `${m.total_avg * 10}%`, background: scoreColor(m.total_avg) }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-muted">{t('communityStats.mediaEmpty')}</p>
          )}
        </section>
      </div>

      {works.length > 0 && (
        <section className="space-y-4">
          <Ornament />
          <h2 className="font-serif text-2xl text-ink">{t('communityStats.myWorks')}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {works.map((w) => (
              <CommunityWorkCard key={w.id} work={w} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
