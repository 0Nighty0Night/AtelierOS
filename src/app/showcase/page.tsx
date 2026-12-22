'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import { Ornament } from '@/components/atoms/ornament';
import { SketchUnderline } from '@/components/atoms/sketch-underline';

interface Item {
  id: string;
  caption: string;
  author: string | null;
}

/** Publiczna wystawa wybranych prac — widoczna bez konta, z zaproszeniem do dołączenia. */
export default function ShowcasePage() {
  const { t } = useI18n();
  const { user } = useSession();
  const [items, setItems] = useState<Item[] | null>(null);

  useEffect(() => {
    let off = false;
    fetch('/api/public/showcase')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: Item[] }) => !off && setItems(d.items ?? []))
      .catch(() => !off && setItems([]));
    return () => {
      off = true;
    };
  }, []);

  return (
    <div className="space-y-10">
      <header className="space-y-3 text-center">
        <p className="eyebrow mx-auto">{t('showcase.eyebrow')}</p>
        <h1 className="display-serif text-4xl text-ink sm:text-6xl">
          <SketchUnderline>{t('showcase.title')}</SketchUnderline>
        </h1>
        <p className="mx-auto max-w-xl text-sm leading-relaxed text-ink-muted">
          {t('showcase.subtitle')}
        </p>
      </header>

      {items === null ? (
        <div className="flex justify-center py-16">
          <Loader2 className="animate-spin text-ink-muted" size={20} />
        </div>
      ) : items.length === 0 ? (
        <p className="py-12 text-center text-sm text-ink-muted">{t('showcase.empty')}</p>
      ) : (
        <ul className="columns-2 gap-4 sm:columns-3 [&>li]:mb-4">
          {items.map((it, i) => (
            <li key={it.id} className="break-inside-avoid">
              <figure
                className="card-atelier ink-shadow overflow-hidden border border-line bg-surface/80"
                style={{ transform: `rotate(${((i % 5) - 2) * 0.35}deg)` }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/public/showcase/${it.id}/image`}
                  alt={it.caption || t('showcase.altFallback')}
                  loading="lazy"
                  decoding="async"
                  className="block w-full"
                />
                <figcaption className="space-y-0.5 px-3 py-2">
                  {it.caption && (
                    <p className="line-clamp-2 font-serif text-sm text-ink">{it.caption}</p>
                  )}
                  <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
                    {it.author ?? t('showcase.anonymous')}
                  </p>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      )}

      <Ornament>✦</Ornament>

      <section className="paper-section mx-auto max-w-xl space-y-4 rounded-3xl border border-line p-8 text-center">
        <h2 className="font-serif text-2xl text-ink">{t('showcase.ctaTitle')}</h2>
        <p className="text-sm leading-relaxed text-ink-muted">{t('showcase.ctaBody')}</p>
        <Link
          href={user ? '/community' : '/register?next=/community'}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
        >
          {user ? t('showcase.ctaMember') : t('showcase.ctaJoin')}
          <ArrowRight size={14} />
        </Link>
      </section>
    </div>
  );
}
