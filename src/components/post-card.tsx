'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Download,
  Flag,
  Heart,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Send,
  Share2,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PostRecord, deletePost, timeAgo } from '@/lib/community-client';
import {
  PostComment,
  addPostComment,
  loadPostComments,
  togglePostLike,
  togglePostReaction,
} from '@/lib/social-client';
import { submitReport } from '@/lib/reports-client';
import { setPostCurated } from '@/lib/admin-client';
import {
  REACTION_GLYPHS,
  REACTION_KINDS,
  ReactionKind,
  emptyReactions,
  toggleReaction,
} from '@/lib/reactions';
import { useSession } from '@/components/session-provider';
import { AdminBadge, BannedBadge } from '@/components/admin-badge';
import { ScoreBars } from '@/components/score-bars';
import { useI18n } from '@/lib/i18n/context';

type ShareStatus = 'idle' | 'copied' | 'error';
type ReportStatus = 'idle' | 'sent' | 'error';

function initialOf(name: string | null | undefined): string {
  return (name?.[0] ?? '?').toUpperCase();
}

/**
 * Legacy, synchronous copy path. Needed because `navigator.clipboard` only
 * exists in a secure context (https / localhost) — on a plain `http://` LAN
 * address (used during device testing) it is `undefined`, and on older iOS
 * Safari `writeText()` rejects. `execCommand('copy')` still works there as
 * long as the call happens inside the user gesture, which it does.
 */
function fallbackCopy(text: string): boolean {
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.width = '1px';
    ta.style.height = '1px';
    ta.style.padding = '0';
    ta.style.border = 'none';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    // iOS Safari needs an explicit range, otherwise nothing gets selected.
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.clipboard?.writeText === 'function'
  ) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // NotAllowedError (brak focusu / uprawnień), NotSupportedError itd.
      // Nie jest to powód, żeby poddać się bez spróbowania fallbacku.
    }
  }
  return fallbackCopy(text);
}

export function PostCard({
  post,
  defaultCommentsOpen = false,
  variant = 'feed',
  onDeleted,
}: {
  post: PostRecord;
  defaultCommentsOpen?: boolean;
  variant?: 'feed' | 'detail';
  onDeleted?: (id: string) => void;
}) {
  const { t, language } = useI18n();
  const { user, isAdmin, workspaceMode } = useSession();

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

  const [menuOpen, setMenuOpen] = useState(false);
  const [shareStatus, setShareStatus] = useState<ShareStatus>('idle');
  const [reportStatus, setReportStatus] = useState<ReportStatus>('idle');
  const [imageLoaded, setImageLoaded] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(
    variant === 'detail'
  );
  const [reviewOpen, setReviewOpen] = useState(variant === 'detail');
  const [heartPop, setHeartPop] = useState(false);
  const [curated, setCurated] = useState(!!post.curated_at);
  const [reactions, setReactions] = useState(
    () => post.reactions ?? emptyReactions()
  );
  // Która pieczątka właśnie „przybija” (animacja .stamp-press).
  const [stamping, setStamping] = useState<ReactionKind | null>(null);

  const menuRef = useRef<HTMLDivElement>(null);
  const shareTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reportTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isOwner = user?.id === post.user_id;
  // Plan §10.1: w Community nie pokazujemy recenzji mentora — także cudzych.
  const hasReview =
    workspaceMode !== 'community' &&
    (!!post.mentor_header ||
    (Array.isArray(post.mentor_scores) && post.mentor_scores.length > 0));

  const caption = post.caption ?? '';
  const captionIsLong = caption.length > 140;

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

  // Zamknięcie menu po kliknięciu poza.
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  // Sprzątanie timerów potwierdzenia przy odmontowaniu karty.
  useEffect(
    () => () => {
      if (shareTimer.current) clearTimeout(shareTimer.current);
      if (reportTimer.current) clearTimeout(reportTimer.current);
    },
    []
  );

  function flashShareStatus(status: Exclude<ShareStatus, 'idle'>) {
    setShareStatus(status);
    if (shareTimer.current) clearTimeout(shareTimer.current);
    shareTimer.current = setTimeout(() => setShareStatus('idle'), 1800);
  }

  function flashReportStatus(status: Exclude<ReportStatus, 'idle'>) {
    setReportStatus(status);
    if (reportTimer.current) clearTimeout(reportTimer.current);
    reportTimer.current = setTimeout(() => setReportStatus('idle'), 2200);
  }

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

  async function handleReaction(kind: ReactionKind) {
    if (!user) return;
    const adding = !reactions.mine.includes(kind);
    setReactions((prev) => toggleReaction(prev, kind));
    if (adding) {
      setStamping(kind);
      setTimeout(() => setStamping(null), 450);
    }
    const result = await togglePostReaction(post.id, kind);
    // Serwer zwraca pełny stan; przy błędzie cofamy optymistyczną zmianę.
    setReactions((prev) => result ?? toggleReaction(prev, kind));
  }

  function handleDoubleTapImage() {
    setHeartPop(true);
    setTimeout(() => setHeartPop(false), 800);
    if (!liked) handleLike();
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

  async function sharePost() {
    setMenuOpen(false);

    const url = `${window.location.origin}/p/${post.id}`;
    const title = caption.trim() || authorName;

    // 1) Systemowy arkusz udostępniania (mobile, Windows). Wymaga gestu
    //    użytkownika i bezpiecznego kontekstu — na `http://` po prostu go nie ma.
    if (
      typeof navigator !== 'undefined' &&
      typeof navigator.share === 'function'
    ) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (e) {
        // Zamknięcie arkusza przez użytkownika nie jest błędem — kończymy.
        if (e instanceof Error && e.name === 'AbortError') return;
        // NotAllowedError / brak wsparcia dla `url` itp. → schodzimy do kopiowania.
      }
    }

    // 2) Kopiowanie do schowka: Clipboard API, a gdy padnie — execCommand.
    const ok = await copyTextToClipboard(url);
    flashShareStatus(ok ? 'copied' : 'error');
  }

  async function handleReport() {
    setMenuOpen(false);
    const confirmed =
      typeof window === 'undefined' ||
      window.confirm(t('postCard.reportConfirm'));
    if (!confirmed) return;

    const result = await submitReport(post.id);
    if (result.ok) {
      flashReportStatus('sent');
    } else {
      flashReportStatus('error');
    }
  }

  async function handleDownloadCard() {
    setMenuOpen(false);
    try {
      // Import na żądanie — generator canvasu nie obciąża feedu.
      const [{ createWorkCardImage }, { downloadBlob }] = await Promise.all([
        import('@/lib/work-card-image'),
        import('@/lib/artist-card-image'),
      ]);
      // Ocena ludzi z krytyki → pieczątka Community; bez niej karta i tak powstaje.
      let peer: { total: number; raters: number } | undefined;
      if (post.community_work_id) {
        const { fetchWork } = await import('@/lib/community-works-client');
        const work = await fetchWork(post.community_work_id).catch(() => null);
        if (work?.scores.total_avg != null) {
          peer = { total: work.scores.total_avg, raters: work.scores.rater_count };
        }
      }
      const { blob, fileName } = await createWorkCardImage({
        imageDataUrl: post.image_data,
        caption: post.caption,
        authorName: post.author.display_name,
        createdAt: post.created_at,
        language,
        reactions,
        peer,
      });
      downloadBlob(blob, fileName);
    } catch {
      window.alert(t('card.error'));
    }
  }

  async function handleCurate() {
    setMenuOpen(false);
    const next = !curated;
    setCurated(next);
    const result = await setPostCurated(post.id, next);
    if (!result.ok) {
      setCurated(!next);
      window.alert(t('postCard.curateError'));
    }
  }

  async function handleDelete() {
    if (!confirm(t('postCard.confirmDelete'))) return;
    setMenuOpen(false);
    try {
      await deletePost(post.id);
      onDeleted?.(post.id);
    } catch {}
  }

  const likesText =
    likeCount === 1
      ? t('postCard.likesOne')
      : likeCount >= 2 && likeCount <= 4
      ? t('postCard.likesFew', { n: likeCount })
      : t('postCard.likesMany', { n: likeCount });

  const authorName = post.author.display_name ?? t('common.artist');
  const initial = initialOf(post.author.display_name);

  return (
    <article className="rounded-3xl border border-line bg-surface/70 backdrop-blur-sm">
      <header className="flex items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <Link
          href={`/u/${post.user_id}`}
          className="group flex min-w-0 items-center gap-3"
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
            <div className="flex flex-wrap items-center gap-1.5">
              <p className="truncate text-sm font-medium leading-tight text-ink group-hover:text-primary">
                {authorName}
              </p>
              {post.author.is_admin && <AdminBadge size="xs" />}
              {post.author.is_banned && <BannedBadge size="xs" />}
            </div>
            <p className="font-mono text-[10px] uppercase tracking-[0.15em] text-ink-muted">
              {timeAgo(post.created_at, language)}
              {curated && (
                <span className="text-primary"> · {t('feed.curated')}</span>
              )}
            </p>
          </div>
        </Link>

        <div ref={menuRef} className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={t('postCard.menuAria')}
            aria-expanded={menuOpen}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-muted transition hover:bg-surface-2 hover:text-ink"
          >
            <MoreHorizontal size={16} strokeWidth={2} />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full z-30 mt-1 w-52 overflow-hidden rounded-2xl border border-line bg-surface ink-shadow">
              <button
                type="button"
                onClick={sharePost}
                className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs text-ink transition hover:bg-surface-2"
              >
                <Share2 size={13} strokeWidth={1.75} />
                {shareStatus === 'copied'
                  ? t('postCard.copied')
                  : t('postCard.copyLink')}
              </button>
              <button
                type="button"
                onClick={handleDownloadCard}
                className="flex w-full items-center gap-2 border-t border-line/60 px-3 py-2.5 text-left text-xs text-ink transition hover:bg-surface-2"
              >
                <Download size={13} strokeWidth={1.75} />
                {t('card.download')}
              </button>
              {variant === 'feed' && (
                <Link
                  href={`/p/${post.id}`}
                  onClick={() => setMenuOpen(false)}
                  className="flex w-full items-center gap-2 border-t border-line/60 px-3 py-2.5 text-left text-xs text-ink transition hover:bg-surface-2"
                >
                  <MessageCircle size={13} strokeWidth={1.75} />
                  {t('postCard.openPost')}
                </Link>
              )}
              {!isOwner && (
                <button
                  type="button"
                  onClick={handleReport}
                  className="flex w-full items-center gap-2 border-t border-line/60 px-3 py-2.5 text-left text-xs text-ink transition hover:bg-surface-2"
                >
                  <Flag size={13} strokeWidth={1.75} />
                  {t('postCard.reportWork')}
                </button>
              )}
              {!isOwner && (
                <Link
                  href={`/contact?kind=content&url=${encodeURIComponent(`/p/${post.id}`)}`}
                  className="flex w-full items-center gap-2 border-t border-line/60 px-3 py-2.5 text-left text-xs text-ink transition hover:bg-surface-2"
                >
                  <Flag size={13} strokeWidth={1.75} />
                  {t('contact.reportFull')}
                </Link>
              )}
              {isAdmin && (
                <button
                  type="button"
                  onClick={handleCurate}
                  className="flex w-full items-center gap-2 border-t border-line/60 px-3 py-2.5 text-left text-xs text-ink transition hover:bg-surface-2"
                >
                  <Sparkles size={13} strokeWidth={1.75} />
                  {curated ? t('postCard.uncurate') : t('postCard.curate')}
                </button>
              )}
              {isOwner && (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="flex w-full items-center gap-2 border-t border-line/60 px-3 py-2.5 text-left text-xs text-accent transition hover:bg-accent/10"
                >
                  <Trash2 size={13} strokeWidth={1.75} />
                  {t('postCard.deletePost')}
                </button>
              )}
            </div>
          )}
        </div>
      </header>

      <div
        onDoubleClick={handleDoubleTapImage}
        className="relative select-none overflow-hidden bg-canvas"
        style={{ touchAction: 'manipulation' }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={post.image_data}
          alt={post.caption ?? t('common.work')}
          loading="lazy"
          decoding="async"
          onLoad={() => setImageLoaded(true)}
          className={[
            'w-full transition-opacity duration-300',
            variant === 'feed'
              ? 'aspect-square object-cover'
              : 'max-h-[80vh] object-contain',
            imageLoaded ? 'opacity-100' : 'opacity-0',
          ].join(' ')}
        />
        {/*
          Placeholder w trakcie dekodowania zdjęcia. Klasa `.skeleton`
          (globals.css) zamiast `animate-pulse bg-surface-2` — ten sam
          shimmer co `PostCardsSkeleton` i `loading.tsx`, więc przejście
          „skeleton → zdjęcie” nie zmienia rodzaju animacji w połowie.
        */}
        {!imageLoaded && (
          <div
            className={[
              'skeleton rounded-none',
              variant === 'feed'
                ? 'absolute inset-0'
                : 'absolute inset-0 aspect-[4/5]',
            ].join(' ')}
          />
        )}
        {heartPop && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <Heart
              size={90}
              fill="white"
              strokeWidth={0}
              className="text-white opacity-90 drop-shadow-2xl"
            />
          </div>
        )}
      </div>

      <div className="px-3 pt-3 sm:px-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleLike}
            disabled={likeBusy}
            aria-pressed={liked}
            aria-label={liked ? t('postCard.unlikeAria') : t('postCard.likeAria')}
            className={[
              'inline-flex h-9 w-9 items-center justify-center rounded-full transition disabled:opacity-40',
              liked ? 'text-accent' : 'text-ink-muted hover:text-accent',
            ].join(' ')}
          >
            <Heart
              size={22}
              strokeWidth={liked ? 0 : 1.75}
              fill={liked ? 'currentColor' : 'none'}
              className={liked ? 'drop-shadow-[0_0_8px_currentColor]' : ''}
            />
          </button>

          <button
            type="button"
            onClick={openComments}
            aria-expanded={commentsOpen}
            aria-label={t('postCard.commentsAria')}
            className="inline-flex h-9 items-center justify-center gap-1 rounded-full px-2 text-ink-muted transition hover:text-primary"
          >
            <MessageCircle size={21} strokeWidth={1.75} />
            {commentCount > 0 && (
              <span className="text-xs font-medium text-ink">{commentCount}</span>
            )}
          </button>

          <button
            type="button"
            onClick={sharePost}
            aria-label={t('postCard.shareAria')}
            className={[
              'inline-flex h-9 w-9 items-center justify-center rounded-full transition',
              shareStatus === 'copied'
                ? 'text-primary'
                : 'text-ink-muted hover:text-primary',
            ].join(' ')}
          >
            {shareStatus === 'copied' ? (
              <Check size={20} strokeWidth={2} />
            ) : (
              <Share2 size={20} strokeWidth={1.75} />
            )}
          </button>

          {shareStatus !== 'idle' && (
            <span
              role="status"
              aria-live="polite"
              className={[
                'ml-1 text-xs',
                shareStatus === 'copied' ? 'text-primary' : 'text-accent',
              ].join(' ')}
            >
              {shareStatus === 'copied'
                ? t('postCard.copied')
                : t('common.errorLabel')}
            </span>
          )}

          <div
            role="group"
            aria-label={t('reaction.groupAria')}
            className="ml-auto flex items-center gap-0.5"
          >
            {REACTION_KINDS.map((kind) => {
              const active = reactions.mine.includes(kind);
              const count = reactions.counts[kind];
              return (
                <button
                  key={kind}
                  type="button"
                  onClick={() => handleReaction(kind)}
                  disabled={!user}
                  aria-pressed={active}
                  aria-label={t(`reaction.${kind}`)}
                  title={t(`reaction.${kind}`)}
                  className={[
                    'inline-flex h-9 min-w-9 items-center justify-center gap-1 rounded-full px-1.5 transition disabled:opacity-40',
                    active ? 'text-primary' : 'text-ink-muted hover:text-primary',
                  ].join(' ')}
                >
                  <span
                    aria-hidden
                    className={[
                      'font-serif text-[19px] leading-none',
                      stamping === kind ? 'stamp-press' : '',
                    ].join(' ')}
                  >
                    {REACTION_GLYPHS[kind]}
                  </span>
                  {count > 0 && (
                    <span className="font-mono text-[11px] text-ink">{count}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {reportStatus !== 'idle' && (
          <p
            role="status"
            aria-live="polite"
            className={[
              'mt-1 text-xs',
              reportStatus === 'sent' ? 'text-primary' : 'text-accent',
            ].join(' ')}
          >
            {reportStatus === 'sent'
              ? t('postCard.reportSent')
              : t('postCard.reportError')}
          </p>
        )}

        {likeCount > 0 && (
          <p className="mt-1 text-sm font-medium text-ink">{likesText}</p>
        )}
      </div>

      {caption && (
        <div className="px-3 pt-2 sm:px-4">
          <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-ink">
            <Link
              href={`/u/${post.user_id}`}
              className="font-semibold hover:text-primary"
            >
              {authorName}
            </Link>{' '}
            {captionIsLong && !captionExpanded ? (
              <>
                {caption.slice(0, 140).trimEnd()}…
                <button
                  type="button"
                  onClick={() => setCaptionExpanded(true)}
                  className="ml-1 text-xs font-medium text-ink-muted hover:text-ink"
                >
                  {t('common.more')}
                </button>
              </>
            ) : (
              caption
            )}
          </p>
        </div>
      )}

      {post.community_work_id && (
        <div className="mt-3 px-3 sm:px-4">
          <Link
            href={`/critique/${post.community_work_id}`}
            className="inline-flex items-center gap-2 border-b border-dashed border-accent/60 pb-px font-mono text-[10px] uppercase tracking-[0.22em] text-accent transition hover:border-accent"
          >
            <span aria-hidden>✎</span>
            {t('postCard.ratePeer')}
          </Link>
        </div>
      )}

      {hasReview && (
        <div className="mt-3 px-3 sm:px-4">
          <button
            type="button"
            onClick={() => setReviewOpen((v) => !v)}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            {reviewOpen ? t('postCard.hideReview') : t('postCard.showReview')}
            {reviewOpen ? (
              <ChevronUp size={12} strokeWidth={2} />
            ) : (
              <ChevronDown size={12} strokeWidth={2} />
            )}
          </button>

          {reviewOpen && (
            <div className="mt-2 rounded-2xl border border-line bg-surface-2/40 p-3">
              {post.mentor_header && (
                <p className="text-sm italic leading-snug text-ink">
                  „{post.mentor_header}”
                </p>
              )}

              {post.mentor_scores && post.mentor_scores.length > 0 && (
                <div className="mt-3">
                  <ScoreBars scores={post.mentor_scores} />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {!hasReview && variant === 'detail' && (
        <p className="mt-3 px-3 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted/70 sm:px-4">
          {t('postCard.noMentorReview')}
        </p>
      )}

      {!commentsOpen && commentCount > 0 && (
        <button
          type="button"
          onClick={openComments}
          className="mt-2 block px-3 text-xs text-ink-muted transition hover:text-ink sm:px-4"
        >
          {t('postCard.viewComments', { n: commentCount })}
        </button>
      )}

      {commentsOpen && (
        <div className="mt-3 space-y-2 hairline px-3 pt-3 pb-3 sm:px-4">
          {commentsBusy && comments.length === 0 ? (
            <p className="text-xs text-ink-muted">
              {t('postCard.loadingComments')}
            </p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-ink-muted">
              {t('postCard.noComments')}
            </p>
          ) : (
            <ul className="max-h-64 space-y-2 overflow-y-auto pr-1">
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
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted">
                      <Link
                        href={`/u/${c.user_id}`}
                        className="font-medium text-ink hover:text-primary"
                      >
                        {c.author.display_name ?? t('common.artist')}
                      </Link>
                      {c.author.is_admin && <AdminBadge size="xs" />}
                      {c.author.is_banned && <BannedBadge size="xs" />}
                      <span>· {timeAgo(c.created_at, language)}</span>
                    </div>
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

      {!commentsOpen && <div className="h-3" />}
    </article>
  );
}
