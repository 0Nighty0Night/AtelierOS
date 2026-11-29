'use client';

import Link from 'next/link';
import { PostRecord, computeDeltas, timeAgo } from '@/lib/community-client';

export function PostCard({ post }: { post: PostRecord }) {
  const deltas = computeDeltas(post.skills_before, post.skills_after);
  const initial = (post.author.display_name?.[0] ?? '?').toUpperCase();

  return (
    <article className="overflow-hidden rounded-3xl border border-line bg-surface/70 backdrop-blur-sm">
      <header className="border-b border-line/60 p-3 sm:p-4">
        <Link
          href={`/u/${post.user_id}`}
          className="group flex items-center gap-3"
        >
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-xs text-white"
            style={{
              background: post.author.avatar_url
                ? undefined
                : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
            }}
          >
            {post.author.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={post.author.avatar_url}
                alt=""
                className="h-full w-full object-cover"
              />
            ) : (
              initial
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-ink group-hover:text-primary">
              {post.author.display_name ?? 'Artysta'}
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted">
              {timeAgo(post.created_at)}
            </p>
          </div>
        </Link>
      </header>

      <div className="bg-canvas">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={post.image_data}
          alt={post.caption ?? 'Praca'}
          className="mx-auto max-h-[80vh] w-full object-contain"
        />
      </div>

      <div className="space-y-3 p-4">
        {post.caption && (
          <p className="whitespace-pre-wrap break-words text-sm text-ink">
            {post.caption}
          </p>
        )}

        {deltas.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {deltas.map((d) => (
              <span
                key={d.key}
                className={[
                  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[11px]',
                  d.delta > 0
                    ? 'bg-emerald-500/10 text-emerald-500'
                    : 'bg-rose-500/10 text-rose-500',
                ].join(' ')}
                title={`${d.label}: ${d.from} → ${d.to}`}
              >
                {d.delta > 0 ? '+' : ''}
                {d.delta} {d.label}
              </span>
            ))}
          </div>
        ) : (
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted/70">
            brak zmian w paskach
          </p>
        )}
      </div>
    </article>
  );
}
