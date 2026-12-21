'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Award,
  CalendarDays,
  Eye,
  Flame,
  Image as ImageIcon,
  Lightbulb,
  MessageSquare,
  Plus,
  Sparkles,
  Target,
  Trophy,
  Users,
} from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
} from 'recharts';
import { StatBar } from '@/components/stat-bar';
import { DEFAULT_SKILLS } from '@/lib/defaults';
import { getRank, RANKS } from '@/lib/ranks';
import {
  getStreakStatus,
  StreakState,
  StreakStatus,
} from '@/lib/streak';
import { Skill, SkillKey } from '@/lib/types';
import { useSession } from '@/components/session-provider';
import { CommunityStats } from '@/components/community/community-stats';
import { createClient } from '@/lib/supabase/client';
import {
  computeDeltas,
  loadMyLastPost,
  PostRecord,
  SkillDelta,
} from '@/lib/community-client';
import { ClientProfile, loadProfile } from '@/lib/profile-client';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { SocialActor, loadFriendsOverview } from '@/lib/social-client';
import {
  Thought,
  loadFriendsThoughts,
  thoughtExpired,
} from '@/lib/thoughts-client';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

/* ---------- Static config ------------------------------------------------- */

/**
 * Wejście do karty artysty.
 *
 * UWAGA: trzymamy to w jednej stałej, bo route strony karty nie jest częścią
 * tego pliku. Jeśli karta jest w innym miejscu (np. `/card` albo `/artist`),
 * wystarczy zmienić ten jeden string — reszta UI zostaje bez zmian.
 */
const ARTIST_CARD_HREF = '/artist-card';

const AI_ACTIONS: ReadonlyArray<{
  id: string;
  labelKey: TranslationKey;
  promptKey: TranslationKey;
  icon: typeof Sparkles;
}> = [
  {
    id: 'task',
    labelKey: 'stats.actionTask',
    promptKey: 'chat.suggestionTask',
    icon: Sparkles,
  },
  {
    id: 'wip',
    labelKey: 'stats.actionWip',
    promptKey: 'chat.suggestionWip',
    icon: Eye,
  },
  {
    id: 'idea',
    labelKey: 'stats.actionIdea',
    promptKey: 'chat.suggestionIdea',
    icon: Lightbulb,
  },
];

const STREAK_LABEL_KEY: Record<StreakStatus, TranslationKey> = {
  active: 'stats.streakActive',
  risk: 'stats.streakRisk',
  broken: 'stats.streakBroken',
  empty: 'stats.streakStart',
};

function greetingKeyForHour(hour: number): TranslationKey {
  if (hour >= 5 && hour < 12) return 'stats.greetingMorning';
  if (hour >= 12 && hour < 18) return 'stats.greetingAfternoon';
  if (hour >= 18 && hour < 22) return 'stats.greetingEvening';
  return 'stats.greetingNight';
}

/* ---------- Types ------------------------------------------------------- */

interface LastChange {
  sum: number;
  items: SkillDelta[];
}

interface FriendsThoughtEntry {
  actor: SocialActor;
  thought: Thought;
}

/* ---------- Page -------------------------------------------------------- */

/** Plan PR-W9: ten sam moduł 01, inna treść w wariancie Community. */
export default function StatsPage() {
  const { workspaceMode } = useSession();
  return workspaceMode === 'community' ? <CommunityStats /> : <MentorStats />;
}

function MentorStats() {
  const router = useRouter();
  const { user } = useSession();
  const { t } = useI18n();

  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [skills, setSkills] = useState<Skill[]>(DEFAULT_SKILLS);
  const [streak, setStreak] = useState<StreakState>({
    count: 0,
    lastDate: '',
  });
  const [lastChange, setLastChange] = useState<LastChange | null>(null);
  const [lastPost, setLastPost] = useState<PostRecord | null>(null);
  const [friendsThoughts, setFriendsThoughts] = useState<FriendsThoughtEntry[]>(
    []
  );

  // `ready` bramkuje wykres radarowy: dopóki profil się nie wczyta, pokazujemy
  // skeleton zamiast rysować radar od zera i przeskakiwać do realnych wartości.
  // Efekt: jednorazowe, płynne wejście wykresu (animate-chart-in) zamiast
  // "przeskoku" pasków/radaru w trakcie pierwszego renderu.
  const [ready, setReady] = useState(false);

  // Integration counters — fill in from other areas of the app.
  const [worksCount, setWorksCount] = useState(0);
  const [galleryCount, setGalleryCount] = useState(0);
  const [friendsCount, setFriendsCount] = useState(0);

  // Start z 12 (popołudnie) zamiast realnej godziny — unika mismatchu SSR/CSR,
  // potem efekt ustawia właściwą porę.
  const [greetingHour, setGreetingHour] = useState(12);

  async function refreshProfile() {
    const p = await loadProfile();
    if (p) {
      setProfile(p);
      setSkills(p.skills.length ? p.skills : DEFAULT_SKILLS);
      setStreak({
        count: p.streak_count,
        lastDate: p.streak_last_date,
      });
    }
    // Nawet jeśli `loadProfile` padło — odblokowujemy chart. Radar pokaże
    // wtedy DEFAULT_SKILLS (same 0), ale użytkownik nie zostaje na wiecznym
    // skeletonie.
    setReady(true);
  }

  async function refreshFriendsThoughts() {
    const [overview, thoughts] = await Promise.all([
      loadFriendsOverview(),
      loadFriendsThoughts(),
    ]);
    setFriendsCount(overview.friends.length);
    const actorById = new Map(overview.friends.map((f) => [f.id, f]));
    const now = Date.now();
    const entries: FriendsThoughtEntry[] = [];
    for (const thought of thoughts) {
      if (thoughtExpired(thought, now)) continue;
      const actor = actorById.get(thought.user_id);
      if (actor) entries.push({ actor, thought });
    }
    setFriendsThoughts(entries);
  }

  useEffect(() => {
    refreshProfile();
    refreshFriendsThoughts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Liczniki z innych zakładek: prace + galeria. Pobieramy count, nie wiersze.
  useEffect(() => {
    if (!user) {
      setWorksCount(0);
      setGalleryCount(0);
      return;
    }
    let cancelled = false;
    const supabase = createClient();

    supabase
      .from('posts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .then(({ count, error }) => {
        if (cancelled || error) return;
        setWorksCount(count ?? 0);
      });

    supabase
      .from('gallery_items')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .then(({ count, error }) => {
        if (cancelled || error) return;
        setGalleryCount(count ?? 0);
      });

    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    if (!user) return;
    const onFocus = () => {
      refreshProfile();
      refreshFriendsThoughts();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        refreshProfile();
        refreshFriendsThoughts();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  useEffect(() => {
    if (!user) {
      setLastChange(null);
      setLastPost(null);
      return;
    }
    let cancelled = false;
    loadMyLastPost().then((post) => {
      if (cancelled) return;
      if (!post) {
        setLastChange(null);
        setLastPost(null);
        return;
      }
      setLastPost(post);
      const items = computeDeltas(post.skills_before, post.skills_after);
      if (!items.length) {
        setLastChange(null);
        return;
      }
      setLastChange({
        sum: items.reduce((acc, d) => acc + d.delta, 0),
        items,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  useEffect(() => {
    setGreetingHour(new Date().getHours());
    const id = setInterval(
      () => setGreetingHour(new Date().getHours()),
      60000
    );
    return () => clearInterval(id);
  }, []);

  function runQuickAction(prompt: string) {
    router.push(`/chat?prompt=${encodeURIComponent(prompt)}`);
  }

  /* ------- Derived values ------------------------------------------------ */

  const avg = skills.length
    ? Math.round(skills.reduce((a, s) => a + s.value, 0) / skills.length)
    : 0;

  const rank = getRank(avg);
  const nextRank = RANKS.find((r) => r.min > rank.max) ?? null;
  const rankProgress =
    nextRank && nextRank.min > rank.min
      ? Math.min(
          100,
          Math.max(0, ((avg - rank.min) / (nextRank.min - rank.min)) * 100)
        )
      : 100;

  const streakStatus = getStreakStatus(streak);
  const streakLabel = t(STREAK_LABEL_KEY[streakStatus]);
  const streakColor =
    streakStatus === 'active'
      ? 'var(--c-primary)'
      : streakStatus === 'risk'
      ? 'var(--c-accent)'
      : 'var(--c-ink-muted)';

  const rankName = t(`rank.${rank.id}.name` as TranslationKey);
  const rankDescription = t(`rank.${rank.id}.description` as TranslationKey);

  const daysSinceStart = profile?.created_at
    ? Math.max(
        0,
        Math.floor(
          // eslint-disable-next-line react-hooks/purity -- licznik dni; dokładność do dnia, rerender nic nie psuje
          (Date.now() - new Date(profile.created_at).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  const radarData = useMemo(
    () =>
      skills.map((s) => ({
        skill: t(`skill.${s.key as SkillKey}` as TranslationKey),
        value: s.value,
      })),
    [skills, t]
  );

  // Najsłabsza i najmocniejsza umiejętność — używane przez sekcję fokusu
  // („Na sztaludze"). Sortowanie po wartościach, bo radar ma tylko 6 punktów.
  const skillsSorted = useMemo(
    () => [...skills].sort((a, b) => a.value - b.value),
    [skills]
  );
  const weakestSkill = skillsSorted[0] ?? null;
  const strongestSkill = skillsSorted[skillsSorted.length - 1] ?? null;

  const lastChangeTitle = lastChange
    ? lastChange.items
        .map(
          (d) =>
            `${t(`skill.${d.key as SkillKey}` as TranslationKey)} ${
              d.delta > 0 ? '+' : ''
            }${d.delta} (${d.from}→${d.to})`
        )
        .join(' · ')
    : '';

  const displayName = profile?.display_name?.trim();
  const greeting = t(greetingKeyForHour(greetingHour));
  const heroTitle = displayName ? `${greeting}, ${displayName}` : greeting;

  const publicProfileHref = user ? `/u/${user.id}` : '/profile';

  /* ------- Render -------------------------------------------------------- */

  return (
    <div className="space-y-10">
      {/* --- Hero: pozdrowienie + CTA + dekoracyjne plamy gradientu --- */}
      <header className="relative overflow-hidden rounded-3xl border border-line bg-surface/60 p-6 backdrop-blur-sm sm:p-8">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full opacity-25 blur-3xl"
          style={{ background: 'var(--c-primary)' }}
        />
        <div
          aria-hidden
          className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full opacity-20 blur-3xl"
          style={{ background: 'var(--c-accent)' }}
        />
        <div className="relative space-y-3">
          <p className="eyebrow">{t('stats.module')}</p>
          <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
            <SketchUnderline>{heroTitle}</SketchUnderline>
          </h1>
          <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
            {t('stats.subtitle')}
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Link
              href="/chat"
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
            >
              <Sparkles size={14} strokeWidth={2} />
              {t('chat.title')}
            </Link>
            <Link
              href="/community"
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-4 py-2 text-sm text-ink transition hover:bg-surface-2"
            >
              <MessageSquare size={14} strokeWidth={1.75} />
              {t('community.title')}
            </Link>
            {/*
              Nowe, główne wejście do karty artysty. Wcześniej link siedział
              w górnym pasku i na widoku telefonowym nie było już na niego
              miejsca. Tutaj jest wyróżniony (tint primary), więc nie ginie
              wśród pozostałych akcji.
            */}
            <Link
              href={ARTIST_CARD_HREF}
              className="inline-flex items-center gap-2 rounded-full border border-primary/40 bg-primary/10 px-4 py-2 text-sm text-ink transition hover:bg-primary/15"
            >
              <Award size={14} strokeWidth={1.75} />
              {t('nav.artistCard')}
            </Link>
            <Link
              href={publicProfileHref}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/40 px-4 py-2 text-sm text-ink-muted transition hover:bg-surface-2 hover:text-ink"
            >
              <Users size={14} strokeWidth={1.75} />
              {t('stats.actionProfile')}
            </Link>
          </div>
        </div>
      </header>

      {/*
        Ornament jako oddech między hero a treścią. Wewnątrz wrappera z
        `flex justify-center`, więc nie koliduje z `space-y-10` na głównym
        kontenerze — normalnie dostaje margines górny od rodzica.
      */}
      <div className="flex justify-center">
        <Ornament className="w-40" />
      </div>

      {/* --- Myśli znajomych (24h) --- */}
      {friendsThoughts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-2xl text-ink">
              {t('stats.friendsThoughtsTitle')}
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              💭 24h
            </span>
          </div>
          <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pb-1">
            {friendsThoughts.map(({ actor, thought }) => {
              const name = actor.display_name ?? t('common.artist');
              const initial = (actor.display_name?.[0] ?? '?').toUpperCase();
              return (
                <Link
                  key={actor.id}
                  href={`/u/${actor.id}`}
                  className="group flex w-56 shrink-0 flex-col gap-2 rounded-2xl border border-line bg-surface/70 p-3 transition hover:border-primary/40 hover:bg-surface-2/60"
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-[10px] text-white"
                      style={{
                        background: actor.avatar_url
                          ? undefined
                          : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                      }}
                    >
                      {actor.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={actor.avatar_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initial
                      )}
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-medium text-ink group-hover:text-primary">
                      {name}
                    </span>
                  </div>
                  <p className="line-clamp-3 whitespace-pre-wrap break-words text-xs leading-relaxed text-ink-muted">
                    💭 {thought.content}
                  </p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* --- Karty: Ranga / Średnia / Seria / Podróż --- */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {/* Ranga + progress do następnej */}
        <div className="col-span-2 sm:col-span-1 rounded-3xl border border-line bg-surface/70 p-4 backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2/60 sm:p-5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Award size={14} strokeWidth={1.75} />
            {t('stats.rank')}
          </div>
          <div className="mt-2 font-serif text-2xl text-ink">{rankName}</div>
          <div className="mt-1 text-xs text-ink-muted">{rankDescription}</div>
          {nextRank ? (
            <>
              <div className="mt-3 flex items-baseline justify-between text-[10px] text-ink-muted">
                <span className="font-mono text-ink">{avg}</span>
                <span className="truncate pl-2">
                  {t('stats.nextRank')}:{' '}
                  {t(`rank.${nextRank.id}.name` as TranslationKey)} (
                  {nextRank.min})
                </span>
              </div>
              <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-2">
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{
                    width: `${rankProgress}%`,
                    background:
                      'linear-gradient(90deg, var(--c-primary), var(--c-accent))',
                  }}
                />
              </div>
            </>
          ) : (
            <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">
              {t('stats.maxRank')}
            </p>
          )}
        </div>

        {/* Średnia + delta */}
        <div className="rounded-3xl border border-line bg-surface/70 p-4 backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2/60 sm:p-5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Target size={14} strokeWidth={1.75} />
            {t('stats.average')}
            {lastChange && (
              <span
                className={[
                  'ml-1 inline-flex items-center rounded-full px-2 py-0.5 font-mono text-[10px] leading-none',
                  lastChange.sum > 0
                    ? 'bg-emerald-500/15 text-emerald-500'
                    : lastChange.sum < 0
                    ? 'bg-rose-500/15 text-rose-500'
                    : 'bg-surface-2 text-ink-muted',
                ].join(' ')}
                title={lastChangeTitle || t('stats.lastWork')}
              >
                {lastChange.sum > 0 ? '+' : ''}
                {lastChange.sum}
              </span>
            )}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span
              className="font-serif text-4xl font-medium"
              style={{
                background:
                  'linear-gradient(90deg, var(--c-primary), var(--c-accent))',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                color: 'transparent',
              }}
            >
              {avg}
            </span>
            <span className="font-mono text-xs text-ink-muted">/ 100</span>
          </div>
          <p className="mt-2 hidden text-[10px] uppercase tracking-[0.2em] text-ink-muted/70 sm:block">
            {t('stats.mentorNote')}
          </p>
        </div>

        {/* Seria dni */}
        <div className="rounded-3xl border border-line bg-surface/70 p-4 backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2/60 sm:p-5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <Flame
              size={14}
              strokeWidth={1.75}
              style={{ color: streakColor }}
            />
            {t('stats.streak')}
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-serif text-4xl font-medium text-ink">
              {streak.count}
            </span>
            <span className="font-mono text-xs text-ink-muted">
              {t('stats.days')}
            </span>
          </div>
          <div className="mt-1 text-xs" style={{ color: streakColor }}>
            {streakLabel}
          </div>
        </div>

        {/* Podróż — mini-silnik liczb z innych zakładek */}
        <div className="col-span-2 sm:col-span-1 rounded-3xl border border-line bg-surface/70 p-4 backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2/60 sm:p-5">
          <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            <CalendarDays size={14} strokeWidth={1.75} />
            {t('stats.journey')}
          </div>
          <ul className="mt-2 space-y-1 text-xs">
            <li className="flex items-center justify-between gap-2">
              <span className="truncate text-ink-muted">
                {t('stats.daysSinceStart')}
              </span>
              <span className="font-mono font-semibold text-ink">
                {daysSinceStart}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="truncate text-ink-muted">
                {t('stats.worksCount')}
              </span>
              <span className="font-mono font-semibold text-ink">
                {worksCount}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="truncate text-ink-muted">
                {t('stats.galleryCount')}
              </span>
              <span className="font-mono font-semibold text-ink">
                {galleryCount}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2">
              <span className="truncate text-ink-muted">
                {t('stats.friendsCount')}
              </span>
              <span className="font-mono font-semibold text-ink">
                {friendsCount}
              </span>
            </li>
          </ul>
        </div>
      </section>

      {/* --- NA SZTALUDZE: najsłabsza i najmocniejsza umiejętność.
          Liczone z `skills` (już wczytane) — zero nowych zapytań, zero
          dodatkowych stanów. Dwa `card-atelier` (asymetryczne promienie),
          więc sekcja czyta się jak strony zeszytu, nie jak panel SaaS. --- */}
      {weakestSkill && strongestSkill && (
        <section className="grid gap-3 sm:grid-cols-2">
          <article className="card-atelier flex flex-col gap-2 p-5">
            <span className="plate-label">{t('stats.focusWeakest')}</span>
            <p className="mt-1 font-serif text-2xl leading-tight text-ink">
              {t(`skill.${weakestSkill.key as SkillKey}` as TranslationKey)}
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-serif text-3xl font-medium text-accent">
                {weakestSkill.value}
              </span>
              <span className="font-mono text-xs text-ink-muted">/ 100</span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${weakestSkill.value}%`,
                  background:
                    'linear-gradient(90deg, var(--c-accent), var(--c-primary))',
                }}
              />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {t('stats.focusBody')}
            </p>
            <Link
              href="/chat"
              className="mt-3 inline-flex w-fit items-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-medium text-white transition hover:opacity-90"
            >
              <Sparkles size={13} strokeWidth={2} />
              {t('stats.focusCta')}
            </Link>
          </article>

          <article className="card-atelier flex flex-col gap-2 p-5">
            <span className="plate-label">{t('stats.focusStrongest')}</span>
            <p className="mt-1 font-serif text-2xl leading-tight text-ink">
              {t(`skill.${strongestSkill.key as SkillKey}` as TranslationKey)}
            </p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-serif text-3xl font-medium text-primary">
                {strongestSkill.value}
              </span>
              <span className="font-mono text-xs text-ink-muted">/ 100</span>
            </div>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full transition-[width] duration-700"
                style={{
                  width: `${strongestSkill.value}%`,
                  background:
                    'linear-gradient(90deg, var(--c-primary), var(--c-accent))',
                }}
              />
            </div>
            <p className="mt-3 text-sm leading-relaxed text-ink-muted">
              {t('stats.mentorNote')}
            </p>
          </article>
        </section>
      )}

      {/* --- Umiejętności: paski + radar pajączkowy --- */}
      <section className="rounded-3xl border border-line bg-surface/70 p-6 backdrop-blur-sm sm:p-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            <h2 className="font-serif text-2xl text-ink">
              {t('stats.barsTitle')}
            </h2>
            <div className="space-y-6">
              {skills.map((s) => (
                <StatBar
                  key={s.key}
                  label={t(`skill.${s.key}` as TranslationKey)}
                  value={s.value}
                />
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="font-serif text-2xl text-ink">
              {t('stats.radarTitle')}
            </h2>
            <div className="w-full" style={{ height: 340 }}>
              {ready ? (
                <div className="animate-chart-in h-full w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData} outerRadius="65%">
                      <PolarGrid stroke="var(--c-line)" />
                      <PolarAngleAxis
                        dataKey="skill"
                        tick={{ fill: 'var(--c-ink-muted)', fontSize: 10 }}
                      />
                      <PolarRadiusAxis
                        angle={90}
                        domain={[0, 100]}
                        tick={false}
                        axisLine={false}
                      />
                      <Radar
                        dataKey="value"
                        stroke="var(--c-accent)"
                        strokeWidth={2}
                        fill="var(--c-primary)"
                        fillOpacity={0.35}
                        isAnimationActive
                        animationDuration={900}
                        animationEasing="ease-out"
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="skeleton h-full w-full rounded-3xl" />
              )}
            </div>
          </div>
        </div>

        <div className="mt-6 border-t border-line/60 pt-4">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted/70">
            {t('stats.mentorNote')}
          </p>
        </div>
      </section>

      {/* --- Szybkie akcje: AI + skróty nawigacyjne --- */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between">
          <h2 className="font-serif text-2xl text-ink">
            {t('stats.quickActions')}
          </h2>
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
            {t('stats.onDemand')}
          </span>
        </div>

        {/* Akcje AI (prompt do mentora) */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {AI_ACTIONS.map((action) => {
            const Icon = action.icon;
            return (
              <button
                key={action.id}
                onClick={() => runQuickAction(t(action.promptKey))}
                className="group flex flex-col items-start gap-2 rounded-2xl border border-line bg-surface/70 p-4 text-left backdrop-blur-sm transition hover:-translate-y-0.5 hover:border-primary/50 hover:bg-surface-2/70"
              >
                <span
                  className="flex h-9 w-9 items-center justify-center rounded-full text-white"
                  style={{
                    background:
                      'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                    boxShadow:
                      '0 6px 18px color-mix(in srgb, var(--c-primary) 30%, transparent)',
                  }}
                >
                  <Icon size={16} strokeWidth={1.75} />
                </span>
                <span className="text-sm leading-snug text-ink">
                  {t(action.labelKey)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Skróty nawigacyjne — inne zakładki / profil publiczny / karta / wyzwania */}
        <div className="space-y-2">
          <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
            {t('stats.navigate')}
          </p>
          {/*
            Sześć kafelków. `sm:grid-cols-3` daje 2 rzędy po 3,
            `lg:grid-cols-6` — jeden rząd na szerokim ekranie (6 × ~163 px
            przy max-w-5xl, więc teksty typu „Społeczność" mieszczą się bez
            brzydkiego zawijania). Wcześniej 5 kafelków na `lg:grid-cols-5`
            zostawiało ostatni sam w drugim rzędzie, gdy doszła karta —
            teraz siatka jest równa.
          */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            <Link
              href="/community/new"
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-2 text-xs text-ink-muted transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2 hover:text-ink"
            >
              <Plus size={13} strokeWidth={2} />
              <span className="truncate">{t('stats.actionAddWork')}</span>
            </Link>
            <Link
              href="/gallery"
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-2 text-xs text-ink-muted transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2 hover:text-ink"
            >
              <ImageIcon size={13} strokeWidth={1.75} />
              <span className="truncate">{t('stats.actionGallery')}</span>
            </Link>
            <Link
              href="/community"
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-2 text-xs text-ink-muted transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2 hover:text-ink"
            >
              <Users size={13} strokeWidth={1.75} />
              <span className="truncate">{t('community.title')}</span>
            </Link>
            <Link
              href={publicProfileHref}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-2 text-xs text-ink-muted transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2 hover:text-ink"
            >
              <CalendarDays size={13} strokeWidth={1.75} />
              <span className="truncate">{t('stats.actionProfile')}</span>
            </Link>
            {/* Drugie wejście do karty — spójne z resztą skrótów. */}
            <Link
              href={ARTIST_CARD_HREF}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-2 text-xs text-ink-muted transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2 hover:text-ink"
            >
              <Award size={13} strokeWidth={1.75} />
              <span className="truncate">{t('nav.artistCard')}</span>
            </Link>
            {/*
              Wyzwania (backlog #9). Tuż obok karty — oba elementy to
              „długoterminowe” praktyki, więc trzymamy je w jednym rzędzie.
              Prowadzi do `/challenges` (lista) — szczegóły wyzwania są już
              z tego miejsca jednym klikiem.
            */}
            <Link
              href="/challenges"
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-2 text-xs text-ink-muted transition hover:-translate-y-0.5 hover:border-primary/40 hover:bg-surface-2 hover:text-ink"
            >
              <Trophy size={13} strokeWidth={1.75} />
              <span className="truncate">{t('nav.challenges')}</span>
            </Link>
          </div>
        </div>
      </section>

      {/* --- Ostatnia praca --- */}
      {lastPost && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-serif text-2xl text-ink">
              {t('stats.lastWork')}
            </h2>
            <Link
              href={`/p/${lastPost.id}`}
              className="text-xs text-primary hover:underline"
            >
              {t('social.openPost')}
            </Link>
          </div>
          <Link
            href={`/p/${lastPost.id}`}
            className="group flex flex-col gap-3 overflow-hidden rounded-3xl border border-line bg-surface/70 p-3 transition hover:-translate-y-0.5 hover:border-primary/40 sm:flex-row sm:items-center"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lastPost.image_data}
              alt={lastPost.caption ?? t('common.work')}
              className="h-40 w-full rounded-2xl object-cover sm:h-24 sm:w-24"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-ink">
                {lastPost.caption || t('profile.noCaption')}
              </p>
              {lastPost.mentor_header && (
                <p className="mt-0.5 truncate text-xs italic text-ink-muted">
                  „{lastPost.mentor_header}”
                </p>
              )}
            </div>
          </Link>
        </section>
      )}
    </div>
  );
}
