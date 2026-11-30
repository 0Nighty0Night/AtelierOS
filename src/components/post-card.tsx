'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Heart, Loader2, MessageCircle, Send } from 'lucide-react';
import { PostRecord, timeAgo } from '@/lib/community-client';
import {
  PostComment,
  addPostComment,
  loadPostComments,
  togglePostLike,
} from '@/lib/social-client';
import { useI18n } from '@/lib/i18n/context';

function scoreColor(v: number): string {
  if (v <= 3) return '#e11d48';
  if (v <= 6) return '#f59e0b';
  if (v <= 8) return '#84cc16';
  return '#22c55e';
}

export function PostCard({
  post,
  defaultCommentsOpen = false,
}: {
  post: PostRecord;
  defaultCommentsOpen?: boolean;
}) {
  const { t, language } = useI18n();

  const [liked, setLiked] = useState(post.liked_by_me ?? false);
  const [likeCount, setLikeCount] = useState(post.like_count ?? 0);
  const [likeBusy, setLikeBusy] = useState(false);

  const [commentCount, setCommentCount] = useState(post.comment_count ?? 0);
  const [commentsOpen, setCommentsOpen] = useState(defaultCommentsOpen);
  const [comments, setComments] = useState<PostComment[]>([]);
  const [commentsLoaded, setCommentsLoaded] = useState(false);
  const [commentsBusy, setCommentsBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [postBusy, setPostBusy] = useState(false);

  const initial = (post.author.display_name?.[0] ?? '?').toUpperCase();
  const hasReview =
    !!post.mentor_header ||
    (Array.isArray(post.mentor_scores) && post.mentor_scores.length > 0);

  // Podstrona posta: komentarze widoczne od razu, bez klikania.
  useEffect(() => {
    if (!defaultCommentsOpen) return;
    let cancelled = false;
    setCommentsBusy(true);
    loadPostComments(post.id).then((list) => {
      if (cancelled) return;
      setComments(list);
      setCommentsLoaded(true);
      setCommentsBusy(false);
    });
    return () => {
      cancelled = true;
    };
  }, [post.id, defaultCommentsOpen]);

  async function handleLike() {
    if (likeBusy) return;
    setLikeBusy(true);
    const result = await togglePostLike(post.id);
    if (result) {
      setLiked(result.liked);
      setLikeCount(result.count);
    }
    setLikeBusy(false);
  }

  async function openComments() {
    const next = !commentsOpen;
    setCommentsOpen(next);
    if (!next || commentsLoaded || commentsBusy) return;
    setCommentsBusy(true);
    const list = await loadPostComments(post.id);
    setComments(list);
    setCommentsLoaded(true);
    setCommentsBusy(false);
  }

  async function submitComment() {
    const text = draft.trim();
    if (!text || postBusy) return;
    setPostBusy(true);
    const created = await addPostComment(post.id, text);
    if (created) {
      setComments((prev) => [...prev, created]);
      setCommentCount((prev) => prev + 1);
      setDraft('');
    }
    setPostBusy(false);
  }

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
              {post.author.display_name ?? t('common.artist')}
            </p>
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted">
              {timeAgo(post.created_at, language)}
            </p>
          </div>
        </Link>
      </header>

      <div className="bg-canvas">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={post.image_data}
          alt={post.caption ?? t('common.work')}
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
              {t('postCard.mentorReview')}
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
            {t('postCard.noMentorReview')}
          </p>
        )}

        <div className="flex items-center gap-2 border-t border-line/60 pt-3">
          <button
            type="button"
            onClick={handleLike}
            disabled={likeBusy}
            aria-pressed={liked}
            aria-label={liked ? t('postCard.unlikeAria') : t('postCard.likeAria')}
            className={[
              'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition disabled:opacity-50',
              liked
                ? 'border-accent/50 bg-accent/10 text-accent'
                : 'border-line bg-surface-2/50 text-ink-muted hover:border-accent/40 hover:text-accent',
            ].join(' ')}
          >
            <Heart
              size={13}
              strokeWidth={2}
              fill={liked ? 'currentColor' : 'none'}
            />
            {likeCount}
          </button>

          <button
            type="button"
            onClick={openComments}
            aria-expanded={commentsOpen}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface-2/50 px-3 py-1.5 text-xs text-ink-muted transition hover:border-primary/40 hover:text-ink"
          >
            <MessageCircle size={13} strokeWidth={2} />
            {commentCount}
          </button>
        </div>

        {commentsOpen && (
          <div className="space-y-2 rounded-2xl border border-line bg-surface-2/30 p-3">
            {commentsBusy && comments.length === 0 ? (
              <p className="text-xs text-ink-muted">
                {t('postCard.loadingComments')}
              </p>
            ) : comments.length === 0 ? (
              <p className="text-xs text-ink-muted">
                {t('postCard.noComments')}
              </p>
            ) : (
              <ul className="space-y-2">
                {comments.map((c) => (
                  <li key={c.id} className="flex items-start gap-2">
                    <span
                      className="flex h-6 w-6 shrink-0 items-center justify-center overflow-hidden rounded-full font-mono text-[9px] text-white"
                      style={{
                        background: c.author.avatar_url
                          ? undefined
                          : 'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
                      }}
                    >
                      {c.author.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={c.author.avatar_url}
                          alt=""
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        (c.author.display_name?.[0] ?? '?').toUpperCase()
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-ink-muted">
                        <Link
                          href={`/u/${c.user_id}`}
                          className="font-medium text-ink hover:text-primary"
                        >
                          {c.author.display_name ?? t('common.artist')}
                        </Link>{' '}
                        · {timeAgo(c.created_at, language)}
                      </p>
                      <p className="whitespace-pre-wrap break-words text-sm text-ink">
                        {c.content}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex items-end gap-2 pt-1">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    submitComment();
                  }
                }}
                rows={1}
                maxLength={500}
                placeholder={t('postCard.commentPlaceholder')}
                className="min-h-[36px] flex-1 resize-none rounded-xl border border-line bg-surface/80 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-muted/60 focus:border-primary/60"
              />
              <button
                type="button"
                onClick={submitComment}
                disabled={postBusy || !draft.trim()}
                aria-label={t('postCard.addCommentAria')}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-primary text-white transition hover:opacity-90 disabled:opacity-40"
              >
                {postBusy ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Send size={13} strokeWidth={2} />
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
