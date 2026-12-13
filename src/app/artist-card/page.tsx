'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { ArtistCardPanel } from '@/components/artist-card';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import { loadProfile } from '@/lib/profile-client';
import type { ClientProfile } from '@/lib/profile-client';
import { loadMyHandle, loadMyPosts } from '@/lib/community-client';
import { loadFriendsOverview } from '@/lib/social-client';
import { getRank } from '@/lib/ranks';
import { createClient } from '@/lib/supabase/client';
import { RUBRIC } from '@/lib/community-works';

/**
 * Strona karty artysty.
 *
 * Powstała, bo `ARTIST_CARD_HREF` w `src/app/stats/page.tsx` wskazywał na
 * `/artist-card`, a takiego route'u w projekcie nie było — przycisk w
 * statystykach kończył się 404.
 *
 * Strona czyta te same dane, co zakładka Statystyki i Profil:
 *  - `loadProfile()` → nick, avatar, tagline, lokacja, medium, skills[],
 *    streak, created_at (wszystkie te kolumny dodaje migracja 0010),
 *  - `loadMyHandle()` → publiczne ID (chip @handle na karcie),
 *  - `loadMyPosts()` → licznik prac,
 *  - `loadFriendsOverview()` → licznik znajomych.
 *
 * Ranga jest liczona ze średniej umiejętności tym samym helperem, którego
 * używa Statystyki (`getRank`), więc karta i statystyki nigdy się nie rozjadą.
 * Karta i tak umie wyliczyć rangę sama, ale podajemy ją jawnie — wtedy oba
 * widoki pokazują dokładnie to samo.
 *
 * Uwaga o medium: `mediums` z profilu to wolny `text[]` (migracja 0010) i może
 * zawierać id spoza `DRAWING_MEDIA_IDS`. Karta filtruje je przez
 * `cleanArtistCardMediums`, więc nieznane id po prostu nie wyrenderują chipu
 * — brak danych degraduje się do „mniej chipów”, nie do błędu.
 */
export default function ArtistCardPage() {
  const { user, loading: sessionLoading, workspaceMode } = useSession();
  const { t, language } = useI18n();
  const [peer, setPeer] = useState<{ total: number; raters: number; skills: { key: string; value: number }[] } | null>(null);

  const [profile, setProfile] = useState<ClientProfile | null>(null);
  const [handle, setHandle] = useState<string | null>(null);
  const [works, setWorks] = useState<number | null>(null);
  const [friends, setFriends] = useState<number | null>(null);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (sessionLoading) return;

    if (!user) {
      setProfile(null);
      setLoaded(true);
      return;
    }

    let cancelled = false;

    // Profil jest krytyczny — bez niego nie ma karty. Reszta liczników jest
    // opcjonalna: jeśli padnie, karta po prostu ich nie pokaże, zamiast
    // wywalić całą stronę.
    loadProfile().then((p) => {
      if (cancelled) return;
      setProfile(p);
      setLoaded(true);
    });

    loadMyHandle()
      .then((h) => {
        if (!cancelled) setHandle(h);
      })
      .catch(() => {
        /* brak handle = chip się nie pojawi, karta działa dalej */
      });

    loadMyPosts()
      .then((posts) => {
        if (!cancelled) setWorks(posts.length);
      })
      .catch(() => {
        /* licznik prac opcjonalny */
      });

    loadFriendsOverview()
      .then((overview) => {
        if (!cancelled) setFriends(overview.friends.length);
      })
      .catch(() => {
        /* licznik znajomych opcjonalny */
      });

    return () => {
      cancelled = true;
    };
  }, [sessionLoading, user?.id]);

  // Community: paski i pieczątka pochodzą z ocen ludzi (×10), nie z mentora.
  useEffect(() => {
    if (!user || workspaceMode !== 'community') return;
    let cancelled = false;
    createClient()
      .from('community_author_scores')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled || !data || data.total_avg == null) return;
        setPeer({
          total: Number(data.total_avg),
          raters: Number(data.ratings_received),
          skills: RUBRIC.map((key) => ({ key, value: Math.round(Number(data[`avg_${key}`] ?? 0) * 10) })),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [user, workspaceMode]);

  // Pełny URL do udostępnienia liczymy dopiero po montażu — `window` nie
  // istnieje na serwerze, a wpisanie go w renderze skończyłoby się
  // hydration mismatch. Udostępniamy profil publiczny, nie samą kartę.
  useEffect(() => {
    if (!user) {
      setShareUrl(null);
      return;
    }
    setShareUrl(`${window.location.origin}/u/${user.id}`);
  }, [user?.id]);

  if (!loaded || sessionLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-ink-muted">
        <Loader2 size={14} className="animate-spin" />
        {t('artistCard.loading')}
      </div>
    );
  }

  if (!user) {
    return (
      <div className="space-y-4">
        <Link
          href="/stats"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} />
          {t('nav.stats')}
        </Link>
        <div className="rounded-3xl border border-accent/40 bg-accent/10 p-5 text-sm text-ink">
          {t('auth.errorAuth')}
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="space-y-4">
        <Link
          href="/stats"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} />
          {t('nav.stats')}
        </Link>
        <div className="rounded-3xl border border-accent/40 bg-accent/10 p-5 text-sm leading-relaxed text-ink">
          {t('artistCard.loadError')}
        </div>
      </div>
    );
  }

  const skills = peer?.skills ?? profile.skills ?? [];
  const avg = skills.length
    ? Math.round(skills.reduce((a, s) => a + s.value, 0) / skills.length)
    : 0;
  const rank = getRank(avg);

  const daysSinceStart = profile.created_at
    ? Math.max(
        0,
        Math.floor(
          // eslint-disable-next-line react-hooks/purity -- licznik dni; dokładność do dnia, rerender nic nie psuje
          (Date.now() - new Date(profile.created_at).getTime()) /
            (1000 * 60 * 60 * 24)
        )
      )
    : 0;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="flex items-center justify-between gap-2">
        <Link
          href="/stats"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} />
          {t('nav.stats')}
        </Link>
      </header>

      <ArtistCardPanel
        name={profile.display_name?.trim() || t('common.artist')}
        handle={handle}
        avatarUrl={profile.avatar_url}
        tagline={profile.tagline}
        location={profile.location}
        mediums={profile.mediums}
        rank={rank.id}
        skills={skills}
        peer={peer ? { total: peer.total, raters: peer.raters, language } : null}
        streak={profile.streak_count}
        works={works}
        friends={friends}
        daysSinceStart={daysSinceStart}
        shareUrl={shareUrl}
        t={t}
      />
    </div>
  );
}
