'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { LogIn, LogOut, ShieldCheck } from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { SocialHub } from '@/components/social-hub';
import { FriendsRail } from '@/components/friends-rail';
import { RailSpace } from '@/components/rail-space';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import {
  loadAvatarUrl,
  subscribeProfileUpdated,
} from '@/lib/profile-avatar';

/**
 * Wersja UI widoczna obok logo (`(1.0v)` od `lg`). Musi być spójna
 * z `VERSION` w `src/components/atoms/season-stamp.tsx` — patrz CLAUDE.md
 * („Wersja aplikacji w UI”).
 */
const VERSION = '1.0v';

/**
 * Górny pasek aplikacji.
 *
 * Dolny dok `<nav>` został USUNIĘTY — cała nawigacja między modułami
 * (01–06) żyje teraz w lewym panelu „Pracownia” (`StudioRail`). Na
 * telefonie otwiera się on szufladką z zakładki „Więcej” (MobileTabBar).
 *
 * Header pozostaje bez zmian funkcjonalnych: logo, `StatusBadge`,
 * `SocialHub`, ikona admina (od `sm`), avatar i wylogowanie. Rezerwacja
 * `xl:px-72` MUSI zostać, bo po prawej nadal stoi `FriendsRail`,
 * a po lewej `StudioRail` — oba `fixed`, po ~16rem (+ 0.75rem od krawędzi).
 */
export function Nav({ signedIn }: { signedIn: boolean }) {
  const path = usePathname();
  const { user, signOut, isAdmin, workspaceMode } = useSession();
  const { t } = useI18n();
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setAvatarUrl(null);
      return;
    }

    let cancelled = false;
    const refresh = () => {
      loadAvatarUrl().then((url) => {
        if (!cancelled) setAvatarUrl(url);
      });
    };

    refresh();
    const unsub = subscribeProfileUpdated(refresh);

    return () => {
      cancelled = true;
      unsub();
    };
  }, [user?.id, path]);

  const hide =
    path?.startsWith('/login') ||
    path?.startsWith('/register') ||
    path?.startsWith('/auth');

  if (hide) return null;

  const initial = user?.email?.[0]?.toUpperCase() ?? '?';

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50">
        {/* `safe-area-header` dokłada padding-top = wysokość notcha/paska
            statusu. Klasa siedzi na warstwie z tłem i `backdrop-blur`, więc
            rozmycie i dolna linia malują się POD paskiem statusu (tak jak
            chce iOS w trybie standalone), a sama treść headera jest już
            poniżej niego. Nie dodawaj tu `pt-*` z Tailwinda — patrz komentarz
            przy `.safe-area-header` w globals.css. */}
        <div className="safe-area-header border-b border-line/60 bg-canvas/80 backdrop-blur-xl">
          {/* Symetryczna rezerwacja pasa pod `StudioRail` (18rem z lewej)
              i `FriendsRail` (18rem z prawej) — dzięki temu header centruje
              się względem OSI STRONY, a nie względem obszaru
              „viewport − panele boczne”. Musi być identyczna jak w <main>
              (layout.tsx), inaczej logo rozjedzie się z treścią. */}
          <RailSpace signedIn={signedIn}>
            {/*
              Układ headera na telefonie (jeden rząd, bez zawijania):
                • logo — `text-xl`, bez wersji `(1.0v)` (ta od `lg`),
                • `StatusBadge` — wariant compact: bez prefiksu „STATUS:"
                  (szczegóły w status-badge.tsx),
                • `SocialHub` — dwa mniejsze przyciski (h-7/w-7),
                • admin — od `sm` (na 360 px nie ma na niego miejsca;
                  poniżej `sm` panel admina otwiera się z „Pracowni”),
                • avatar + wylogowanie — h-7/w-7.

              Budżet na 360 px: logo ~85 + status ~67 + social ~60
              + avatar 28 + wylogowanie 28 + gapy ~16 + `px-3` (24)
              ≈ 308 px, czyli mieści się z zapasem. Na 320 px zostaje
              ~12 px luzu — dlatego ikona admina włącza się dopiero od `sm`.
            */}
            <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
              <Link
                href="/"
                className="group flex min-w-0 shrink-0 items-baseline gap-1.5 sm:gap-2"
              >
                <span className="font-serif text-xl font-medium tracking-tight text-ink transition-colors group-hover:text-primary sm:text-2xl">
                  Atelier
                </span>
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-ink-muted sm:text-[10px] sm:tracking-[0.25em]">
                  OS
                </span>
                <span className="ml-1 hidden font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted/70 lg:inline">
                  ({VERSION})
                </span>
                {/* Plan §12.1: sufiks wariantu tylko od `lg` — budżet 360 px bez zmian. */}
                {workspaceMode === 'community' && (
                  <span className="hidden font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted/70 lg:inline">
                    · COM
                  </span>
                )}
              </Link>

              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                {user && <StatusBadge />}
                {user && <SocialHub />}
                {user ? (
                  <div className="flex items-center gap-1 sm:gap-1.5">
                    {isAdmin && (
                      <Link
                        href="/admin"
                        aria-label={t('admin.openAdminPanel')}
                        title={t('admin.openAdminPanel')}
                        className="hidden h-8 w-8 items-center justify-center rounded-full border border-primary/40 text-primary transition hover:bg-primary/10 sm:inline-flex"
                      >
                        <ShieldCheck size={14} strokeWidth={2} />
                      </Link>
                    )}
                    <Link
                      href="/profile"
                      className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-[10px] text-white transition hover:opacity-90 sm:h-8 sm:w-8 sm:text-xs"
                      style={{
                        background: avatarUrl
                          ? undefined
                          : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                      }}
                      title={user.email}
                      aria-label={t('a11y.profile')}
                    >
                      {avatarUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={avatarUrl}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        initial
                      )}
                    </Link>
                    <button
                      onClick={signOut}
                      aria-label={t('a11y.logout')}
                      className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-line/60 text-ink-muted transition hover:bg-surface-2 hover:text-ink sm:inline-flex"
                    >
                      <LogOut size={14} strokeWidth={1.75} />
                    </button>
                  </div>
                ) : (
                  <Link
                    href="/login"
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-line/60 bg-surface/60 px-2.5 py-1.5 text-xs text-ink transition hover:bg-surface-2 sm:px-3"
                  >
                    <LogIn size={12} strokeWidth={2} />
                    <span>{t('auth.login')}</span>
                  </Link>
                )}
              </div>
            </div>
          </RailSpace>
        </div>
      </header>

      <FriendsRail />
    </>
  );
}
