'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  BarChart3,
  Images,
  Menu,
  MessagesSquare,
  Sparkles,
  Users,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useSession } from '@/components/session-provider';
import { OPEN_STUDIO_EVENT } from '@/components/studio-rail';
import { OPEN_FRIENDS_EVENT } from '@/components/friends-rail';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

interface Tab {
  href: string;
  labelKey: TranslationKey;
  icon: LucideIcon;
}

// Cztery stałe miejsca + „Więcej" (reszta modułów w szufladce Pracowni).
const MENTOR_TABS: Tab[] = [
  { href: '/stats', labelKey: 'nav.stats', icon: BarChart3 },
  { href: '/chat', labelKey: 'nav.chat', icon: Sparkles },
  { href: '/gallery', labelKey: 'nav.gallery', icon: Images },
];
const COMMUNITY_TABS: Tab[] = [
  { href: '/stats', labelKey: 'nav.stats', icon: BarChart3 },
  { href: '/community', labelKey: 'nav.community', icon: Users },
  { href: '/critique', labelKey: 'nav.critique', icon: MessagesSquare },
];

const itemCls =
  'relative flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 text-[10px] leading-none transition active:scale-95';

/**
 * Dolny pasek zakładek — główna nawigacja na telefonie i tablecie (< xl).
 * Od `xl` zastępują go stałe panele boczne. Wysokość 3.5rem + safe-area
 * mieści się w dolnym paddingu `.safe-area-main` (4rem).
 */
export function MobileTabBar() {
  const path = usePathname();
  const { user, workspaceMode } = useSession();
  const { t } = useI18n();

  const hide =
    !user ||
    path?.startsWith('/login') ||
    path?.startsWith('/register') ||
    path?.startsWith('/auth') ||
    path?.startsWith('/onboarding');
  if (hide) return null;

  const tabs = workspaceMode === 'community' ? COMMUNITY_TABS : MENTOR_TABS;
  const inTabs = tabs.some((x) => path?.startsWith(x.href));

  const cls = (active: boolean) =>
    `${itemCls} ${active ? 'text-primary' : 'text-ink-muted'}`;

  return (
    <nav
      aria-label={t('studioRail.modulesTitle')}
      className="safe-area-tabbar fixed inset-x-0 bottom-0 z-40 border-t border-line/70 bg-canvas/90 backdrop-blur-xl xl:hidden"
    >
      <div className="mx-auto flex h-14 max-w-md items-stretch">
        {tabs.map(({ href, labelKey, icon: Icon }) => {
          const active = !!path?.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={cls(active)}
            >
              <Icon size={20} strokeWidth={active ? 2.1 : 1.6} />
              <span className="max-w-full truncate">{t(labelKey)}</span>
            </Link>
          );
        })}
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_FRIENDS_EVENT))}
          className={cls(false)}
        >
          <Users size={20} strokeWidth={1.6} />
          <span className="max-w-full truncate">{t('friendsRail.title')}</span>
        </button>
        <button
          type="button"
          onClick={() => window.dispatchEvent(new Event(OPEN_STUDIO_EVENT))}
          className={cls(!inTabs)}
        >
          <Menu size={20} strokeWidth={!inTabs ? 2.1 : 1.6} />
          <span className="max-w-full truncate">{t('tabbar.more')}</span>
        </button>
      </div>
    </nav>
  );
}
