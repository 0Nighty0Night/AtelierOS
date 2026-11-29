'use client';

import Link from 'next/link';
import { PostRecord, timeAgo } from '@/lib/community-client';

function scoreColor(v: number): string {
  if (v <= 3) return '#e11d48';
  if (v <= 6) return '#f59e0b';
  if (v <= 8) return '#84cc16';
  return '#22c55e';
}

export function PostCard({ post }: { post: PostRecord }) {
  const initial = (post.author.display_name?.[0] ?? '?').toUpperCase();
  const hasReview =
    !!post.mentor_header ||
    (Array.isArray(post.mentor_scores) && post.mentor_scores.length > 0);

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
          loading="lazy"
          decoding="async"
          className="mx-auto max-h-[80vh] w-full object-contain"
        />
      </div>

      <div className="space-y-3 p-4">
        {post.caption && (
          <p className="whitespace-pre-wrap break-words text-sm text-ink">
            {post.caption}
          </p>
        )}

        {hasReview ? (
          <div className="rounded-2xl border border-line bg-surface-2/40 p-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-ink-muted">
              Opinia mentora · ocena pracy
            </p>

            {post.mentor_header && (
              <p className="mt-1.5 text-sm italic leading-snug text-ink">
                „{post.mentor_header}"
              </p>
            )}

            {post.mentor_scores && post.mentor_scores.length > 0 && (
              <div className="mt-3 space-y-1.5">
                {post.mentor_scores.map((s) => {
                  const pct = (s.value / 10) * 100;
                  return (
                    <div key={s.label} className="space-y-0.5">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="truncate text-ink-muted">
                          {s.label}
                        </span>
                        <span className="font-mono text-ink">{s.value}/10</span>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${pct}%`,
                            background: scoreColor(s.value),
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted/70">
            brak opinii mentora
          </p>
        )}
      </div>
    </article>
  );
}
