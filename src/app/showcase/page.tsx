'use client';

import Link from 'next/link';
import { useEffect, useState, type CSSProperties } from 'react';
import { ArrowRight, Loader2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useSession } from '@/components/session-provider';
import { dailyPrompt, dayNumber, promptDate } from '@/lib/daily-prompt';
import { promptArt } from '@/lib/prompt-art';
import '../works.css';

interface Item {
  id: string;
  caption: string;
  author: string | null;
}

/** The wall fills up with open places, so it never looks abandoned. */
const WALL_SIZE = 7;
const MIN_OPEN_PLACES = 3;

/** Public wall of selected works, plus open places next to a master's take on the same subject. */
export default function ShowcasePage() {
  const { t, language } = useI18n();
  const { user } = useSession();
  const [wall, setWall] = useState<{ items: Item[]; today: number } | null>(
    null
  );

  useEffect(() => {
    let off = false;
    const show = (items: Item[]) =>
      !off && setWall({ items, today: dayNumber(new Date()) });
    fetch('/api/public/showcase')
      .then((r) => (r.ok ? r.json() : { items: [] }))
      .then((d: { items?: Item[] }) => show(d.items ?? []))
      .catch(() => show([]));
    return () => {
      off = true;
    };
  }, []);

  const places = wall
    ? Math.max(MIN_OPEN_PLACES, WALL_SIZE - wall.items.length)
    : 0;

  return (
    <div className="works wl text-ink">
      <header className="wl-head">
        <h1>{t('showcase.title')}</h1>
        <p>{t('showcase.subtitle')}</p>
        <div>
          <Link
            href={user ? '/community' : '/register?next=/community'}
            className="works-cta"
          >
            {t(user ? 'showcase.ctaMember' : 'showcase.ctaJoin')}
            <ArrowRight size={16} />
          </Link>
          <Link href="/today" className="works-link">
            {t('showcase.drawToday')}
          </Link>
        </div>
      </header>

      {!wall ? (
        <div className="wl-wait">
          <Loader2 className="animate-spin" size={20} />
        </div>
      ) : (
        <div
          className="wl-body"
          data-few={
            (wall.items.length > 0 && wall.items.length < 3) || undefined
          }
        >
          <ul className="wl-works">
            {wall.items.map((it) => (
              <li key={it.id}>
                <figure>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={`/api/public/showcase/${it.id}/image`}
                    alt={it.caption || t('showcase.altFallback')}
                    decoding="async"
                  />
                  <figcaption>
                    <strong>{it.author ?? t('showcase.anonymous')}</strong>
                    {it.caption && <p>{it.caption}</p>}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
          <section className="wl-open">
            <header>
              <h2>{t('showcase.openTitle')}</h2>
              <p>{t('showcase.openBody')}</p>
            </header>
            <ul>
              {Array.from({ length: places }, (_, i) => {
                const n = wall.today - i;
                const iso = promptDate(n);
                const p = dailyPrompt(new Date(iso), language);
                const art = promptArt(n);
                return (
                  <li
                    key={iso}
                    style={{ '--r': art.w / art.h } as CSSProperties}
                  >
                    <Link href={`/today?date=${iso}`} prefetch={false}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={art.src}
                        alt=""
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="wl-sheet">
                        <strong>{p.subject}</strong>
                        <em>{p.twist}</em>
                        <b>
                          {t('showcase.openCta')} <ArrowRight size={15} />
                        </b>
                      </span>
                      <small>
                        {art.artist ?? t('today.unknown')}, {art.year}
                      </small>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </div>
  );
}
