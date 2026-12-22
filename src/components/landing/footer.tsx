'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n/context';
import { DiscordIcon } from '@/components/discord-sign-in';
import { DISCORD_INVITE } from '@/lib/discord';

/** Stopka landingu. */
export function LandingFooter() {
  const { t } = useI18n();
  return (
    <footer className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 pb-4 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
      <Link href="/today" className="hover:text-ink">
        {t('today.footer')}
      </Link>
      <Link href="/showcase" className="hover:text-ink">
        {t('showcase.footer')}
      </Link>
      <Link href="/privacy" className="hover:text-ink">
        {t('landing.privacy')}
      </Link>
      <Link href="/terms" className="hover:text-ink">
        {t('landing.terms')}
      </Link>
      <Link href="/contact" className="hover:text-ink">
        {t('contact.link')}
      </Link>
      <a
        href={DISCORD_INVITE}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1.5 hover:text-ink"
      >
        <DiscordIcon size={12} />
        Discord
      </a>
    </footer>
  );
}
