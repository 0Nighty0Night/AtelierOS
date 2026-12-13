'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PostRecord, loadCuratedPosts } from '@/lib/community-client';
import { useI18n } from '@/lib/i18n/context';

/**
 * Pasek „Wybrane” nad feedem Społeczności (PR-O1). Prace podbite przez
 * admina z menu ⋯ w `PostCard`. Brak wyróżnień = nic się nie renderuje,
 * żeby pusta sekcja nie spychała feedu na telefonie.
 */
export function CuratedStrip() {
  const { t } = useI18n();
  const [posts, setPosts] = useState<PostRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    loadCuratedPosts().then((list) => {
      if (!cancelled) setPosts(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  if (posts.length === 0) return null;

  return (
    <section aria-labelledby="curated-title" className="space-y-3">
      <div>
        <p id="curated-title" className="eyebrow">
          {t('feed.curated')}
        </p>
        <p className="mt-1.5 text-sm text-ink-muted">
          {t('feed.curatedSubtitle')}
        </p>
      </div>

      <ul className="-mx-1 flex snap-x gap-3 overflow-x-auto px-1 pb-2">
        {posts.map((p) => (
          <li key={p.id} className="w-40 shrink-0 snap-start sm:w-48">
            <Link
              href={`/p/${p.id}`}
              className="card-atelier group block overflow-hidden border border-line bg-surface ink-shadow"
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- data URL z bazy, next/image nic tu nie da */}
              <img
                src={p.image_data}
                alt={p.caption ?? t('feed.curated')}
                loading="lazy"
                className="aspect-square w-full object-cover transition duration-300 group-hover:scale-[1.02]"
              />
              <span className="block truncate px-3 pt-2 text-xs font-medium text-ink group-hover:text-primary">
                {p.author.display_name ?? t('common.artist')}
              </span>
              <span className="block truncate px-3 pb-2.5 font-serif text-xs italic text-ink-muted">
                {p.caption ?? ' '}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
