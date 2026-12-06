'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  BarChart3,
  Image as ImageIcon,
  LogIn,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
  User,
  Users,
} from 'lucide-react';
import { StatusBadge } from '@/components/status-badge';
import { SocialHub } from '@/components/social-hub';
import { FriendsRail } from '@/components/friends-rail';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import {
  loadAvatarUrl,
  subscribeProfileUpdated,
} from '@/lib/profile-avatar';

const VERSION = '1.1v';

const items: ReadonlyArray<{
  href: string;
  labelKey: TranslationKey;
  icon: typeof BarChart3;
}> = [
  { href: '/stats', labelKey: 'nav.stats', icon: BarChart3 },
  { href: '/community', labelKey: 'nav.community', icon: Users },
  { href: '/chat', labelKey: 'nav.chat', icon: MessageSquare },
  { href: '/gallery', labelKey: 'nav.gallery', icon: ImageIcon },
  { href: '/profile', labelKey: 'nav.profile', icon: User },
  { href: '/settings', labelKey: 'nav.settings', icon: Settings },
];

export function Nav() {
  const path = usePathname();
  const { user, signOut, isAdmin } = useSession();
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
          {/* Symetryczna rezerwacja pasa pod `FriendsRail` (16rem z każdej
              strony) — dzięki temu header centruje się względem OSI STRONY,
              a nie względem obszaru „viewport − dock". Musi być identyczna
              jak w <main> (layout.tsx), inaczej logo rozjedzie się z treścią. */}
          <div className="w-full xl:px-64">
            {/*
              Układ headera na telefonie (jeden rząd, bez zawijania):
                • logo — `text-xl`, bez wersji `(1.1v)` (ta od `lg`),
                • `StatusBadge` — wariant compact: bez prefiksu „STATUS:"
                  (szczegóły w status-badge.tsx),
                • `SocialHub` — dwa mniejsze przyciski (h-7/w-7),
                • admin — od `sm` (na 360 px nie ma na niego miejsca),
                • avatar + wylogowanie — h-7/w-7.

              Budżet na 360 px: logo ~85 + status ~67 + social ~60
              + avatar 28 + wylogowanie 28 + gapy ~16 + `px-3` (24)
              ≈ 308 px, czyli mieści się z zapasem. Na 320 px zostaje
              ~12 px luzu — dlatego ikona admina włącza się dopiero od `sm`.
            */}
            <div className="mx-auto flex h-14 w-full max-w-5xl items-center justify-between gap-2 px-3 sm:gap-3 sm:px-6">
              <Link
                href="/stats"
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
              </Link>

              <div className="flex shrink-0 items-center gap-1 sm:gap-1.5">
                <StatusBadge />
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
                      className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line/60 text-ink-muted transition hover:bg-surface-2 hover:text-ink sm:h-8 sm:w-8"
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
          </div>
        </div>
      </header>

      <FriendsRail />

      <nav className="fixed inset-x-0 bottom-0 z-50">
        {/* `safe-area-nav` robi dokładnie to, co wcześniej inline
            `style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}`, ale
            dodatkowo ogarnia boczne wcięcia w landscape. Padding siedzi na
            warstwie z tłem, więc pasek gestów iOS leży POD panelem, a nie
            zasłania przycisków. */}
        <div className="safe-area-nav border-t border-line/60 bg-canvas/85 backdrop-blur-xl">
          {/* Ta sama symetryczna rezerwacja co w headerze i <main> — środek
              dolnego paska pokrywa się ze środkiem strony. */}
          <div className="w-full xl:px-64">
            <div className="mx-auto flex w-full max-w-lg items-center justify-around gap-0 px-1 py-2">
              {items.map((it) => {
                const active = path?.startsWith(it.href);
                const Icon = it.icon;
                return (
                  <Link
                    key={it.href}
                    href={it.href}
                    aria-current={active ? 'page' : undefined}
                    className="group flex min-w-0 flex-1 flex-col items-center gap-1 rounded-2xl px-0.5 py-1.5 text-[9px] font-medium sm:text-[11px]"
                  >
                    <span
                      className={[
                        'flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all',
                        active
                          ? 'text-white shadow-lg'
                          : 'text-ink-muted group-hover:bg-surface-2/60 group-hover:text-ink',
                      ].join(' ')}
                      style={
                        active
                          ? {
                              background:
                                'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                              boxShadow:
                                '0 6px 18px color-mix(in srgb, var(--c-primary) 35%, transparent)',
                            }
                          : undefined
                      }
                    >
                      <Icon size={18} strokeWidth={active ? 2 : 1.75} />
                    </span>
                    <span
                      className={[
                        'max-w-full truncate',
                        active
                          ? 'text-ink'
                          : 'text-ink-muted transition-colors group-hover:text-ink',
                      ].join(' ')}
                    >
                      {t(it.labelKey)}
                    </span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>
      </nav>
    </>
  );
}
