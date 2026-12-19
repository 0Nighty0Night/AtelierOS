'use client';

import Link from 'next/link';
import { use, useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Loader2 } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { Ornament } from '@/components/atoms/ornament';

interface Portfolio {
  name: string | null;
  bio: string | null;
  tagline: string | null;
  location: string | null;
  website: string | null;
  instagram: string | null;
  artstation: string | null;
  mediums: string[];
  since: string;
  works: { id: string; caption: string }[];
}

/** Publiczne portfolio artysty — link do wklejenia w bio na Instagramie. */
export default function PortfolioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { t, language } = useI18n();
  const [data, setData] = useState<Portfolio | null | undefined>(undefined);

  useEffect(() => {
    let off = false;
    fetch(`/api/public/portfolio/${id}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => !off && setData(d))
      .catch(() => !off && setData(null));
    return () => {
      off = true;
    };
  }, [id]);

  if (data === undefined)
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="animate-spin text-ink-muted" size={20} />
      </div>
    );
  if (data === null)
    return (
      <div className="space-y-4 py-24 text-center">
        <p className="font-serif text-2xl text-ink">{t('portfolio.notFound')}</p>
        <Link href="/" className="text-sm text-accent underline">
          Atelier OS
        </Link>
      </div>
    );

  const year = new Date(data.since).getFullYear();
  const links: [string, string][] = [];
  if (data.website) links.push([data.website.replace(/^https?:\/\//, '').replace(/\/$/, ''), data.website]);
  if (data.instagram) links.push([`instagram · ${data.instagram}`, `https://instagram.com/${data.instagram}`]);
  if (data.artstation) links.push([`artstation · ${data.artstation}`, `https://artstation.com/${data.artstation}`]);

  return (
    <div className="space-y-10">
      <header className="space-y-3 text-center">
        <p className="eyebrow mx-auto">
          {t('portfolio.eyebrow')} · {t('portfolio.since', { year })}
        </p>
        <h1 className="display-serif text-4xl text-ink sm:text-6xl">{data.name ?? t('showcase.anonymous')}</h1>
        {data.tagline && <p className="font-serif text-lg italic text-accent">{data.tagline}</p>}
        {data.bio && <p className="mx-auto max-w-xl text-sm leading-relaxed text-ink-muted">{data.bio}</p>}
        <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-ink-muted">
          {[data.location, ...data.mediums].filter(Boolean).join(' · ')}
        </p>
        {links.length > 0 && (
          <div className="flex flex-wrap justify-center gap-2 pt-1">
            {links.map(([label, href]) => (
              <a
                key={href}
                href={href}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line px-3 text-xs text-ink hover:bg-surface-2"
              >
                {label}
                <ExternalLink size={11} />
              </a>
            ))}
          </div>
        )}
      </header>

      {data.works.length === 0 ? (
        <p className="py-8 text-center text-sm text-ink-muted">{t('portfolio.empty')}</p>
      ) : (
        <ul className="columns-2 gap-4 sm:columns-3 [&>li]:mb-4">
          {data.works.map((w) => (
            <li key={w.id} className="break-inside-avoid">
              <figure className="card-atelier ink-shadow overflow-hidden border border-line bg-surface/80">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={`/api/public/portfolio/${id}/image/${w.id}`}
                  alt={w.caption || t('showcase.altFallback')}
                  loading="lazy"
                  decoding="async"
                  className="block w-full"
                />
                {w.caption && (
                  <figcaption className="line-clamp-2 px-3 py-2 font-serif text-sm text-ink">{w.caption}</figcaption>
                )}
              </figure>
            </li>
          ))}
        </ul>
      )}

      <Ornament>✦</Ornament>
      <p className="text-center">
        <Link
          href="/register"
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-6 py-2.5 text-sm text-ink hover:bg-surface-2"
        >
          {t('portfolio.cta')}
          <ArrowRight size={14} />
        </Link>
      </p>
      <p className="text-center font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted" lang={language}>
        atelieros.dev
      </p>
    </div>
  );
}
