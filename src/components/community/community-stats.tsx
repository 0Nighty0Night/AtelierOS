'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, Plus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer } from 'recharts';
import { StatBar } from '@/components/stat-bar';
import type { TranslationKey } from '@/lib/i18n';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';
import { CommunityWorkCard } from '@/components/community/work-card';
import { mediumLabel } from '@/components/community/critique-preferences';
import { scoreColor } from '@/lib/score-color';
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
    fetchWorks({ userId: user.id }).then((r) => setWorks(r.works.slice(0, 6))).catch(() => {});
  }, [user]);

  const bars = scoreEntries(author);
  const skills = RUBRIC.map((key) => ({ key, value: Math.round((bars.find((b) => b.key === key)?.value ?? 0) * 10) }));
  const stat = (label: string, value: string, hint?: string) => (
    <div className="card-atelier space-y-1 border border-line bg-surface/70 p-5">
      <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">{label}</p>
      <p className="display-serif text-4xl text-ink">{value}</p>
      {hint && <p className="text-xs text-ink-muted">{hint}</p>}
    </div>
  );

  return (
    <div className="space-y-10">
      <header className="paper-section space-y-3 rounded-3xl border border-line bg-surface/60 p-6 sm:p-8">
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
      </header>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {stat(t('communityStats.average'), formatAverage(author?.total_avg, language),
          author ? t('communityStats.averageHint', { works: author.works_rated, n: author.ratings_received }) : t('communityStats.noScores'))}
        {stat(t('communityStats.week'), formatAverage(weekAvg, language), t('communityStats.weekHint'))}
        {stat(t('communityStats.given'), String(given.ratings), t('communityStats.givenHint', { n: given.critiques }))}
        {stat(t('communityStats.shared'), String(sharedCount), t('communityStats.sharedHint'))}
      </section>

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
