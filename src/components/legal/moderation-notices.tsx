'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSession } from '@/components/session-provider';
import { useI18n } from '@/lib/i18n/context';

/** Statement of reasons for a moderation decision, shown until the user confirms reading it. */
export function ModerationNotices() {
  const { t } = useI18n();
  const { user, account } = useSession();
  const [read, setRead] = useState<string[]>([]);
  const notices = (account?.notices ?? []).filter((n) => !read.includes(n.id));
  if (!user || notices.length === 0) return null;

  function markRead(id: string) {
    setRead((prev) => [...prev, id]);
    // If this fails the notice comes back on the next visit.
    void fetch('/api/account/decisions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    }).catch(() => {});
  }

  return (
    <section aria-label={t('decision.region')} className="mb-6 space-y-3">
      {notices.map((n) => (
        <article key={n.id} className="card-atelier space-y-2 border border-accent/40 bg-surface/80 p-4 text-sm text-ink">
          <p className="font-medium">{t(`decision.${n.action}`)}</p>
          {n.excerpt && <p className="text-xs italic text-ink-muted">„{n.excerpt}”</p>}
          <p className="break-words">
            {t('decision.reason')} {n.reason}
          </p>
          <p className="text-xs leading-relaxed text-ink-muted">
            {t(n.ground === 'law' ? 'decision.groundLaw' : 'decision.groundTerms')} {t('decision.human')}
          </p>
          <p className="flex flex-wrap gap-x-5 gap-y-1">
            <Link href={`/contact?kind=appeal&ref=${n.id.slice(0, 8)}`} className="text-primary underline underline-offset-2">
              {t('decision.appeal')}
            </Link>
            <button type="button" onClick={() => markRead(n.id)} className="text-ink-muted hover:text-ink">
              {t('decision.read')}
            </button>
          </p>
        </article>
      ))}
    </section>
  );
}
