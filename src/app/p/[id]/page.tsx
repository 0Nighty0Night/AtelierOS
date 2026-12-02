'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { PostCard } from '@/components/post-card';
import { useSession } from '@/components/session-provider';
import { PostRecord, loadPost } from '@/lib/community-client';
import { adminDeletePost } from '@/lib/admin-client';
import { useI18n } from '@/lib/i18n/context';

export default function PostPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { user, isAdmin } = useSession();
  const postId = params?.id;

  const [post, setPost] = useState<PostRecord | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [adminBusy, setAdminBusy] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);

  useEffect(() => {
    if (!postId) return;
    let cancelled = false;
    loadPost(postId).then((p) => {
      if (cancelled) return;
      setPost(p);
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [postId]);

  if (!loaded) {
    return <div className="text-sm text-ink-muted">{t('post.loading')}</div>;
  }

  if (!post) {
    return (
      <div className="space-y-4">
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> {t('community.title')}
        </Link>
        <p className="text-sm text-ink-muted">{t('post.notFound')}</p>
      </div>
    );
  }

  const canAdminDelete = isAdmin && user?.id !== post.user_id;

  async function handleAdminDelete() {
    if (!post || adminBusy) return;
    const confirmed =
      typeof window === 'undefined' ||
      window.confirm(t('admin.deletePostConfirm'));
    if (!confirmed) return;
    setAdminBusy(true);
    setAdminError(null);
    const res = await adminDeletePost(post.id);
    setAdminBusy(false);
    if (res.ok) {
      router.push('/community');
    } else {
      setAdminError(res.error ?? t('admin.actionError'));
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> {t('community.title')}
        </Link>
        <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          <MessageCircle size={12} strokeWidth={1.75} />
          {t('post.module')}
        </p>
        <p className="text-sm text-ink-muted">
          {t('post.author')}{' '}
          <Link
            href={`/u/${post.user_id}`}
            className="inline-flex items-center gap-1 text-ink transition hover:text-primary"
          >
            <User size={12} strokeWidth={1.75} />
            {post.author.display_name ?? t('common.artist')}
          </Link>
        </p>
      </header>

      <PostCard
        post={post}
        variant="detail"
        defaultCommentsOpen
        onDeleted={() => router.push('/community')}
      />

      {canAdminDelete && (
        <section className="space-y-2 rounded-3xl border border-accent/40 bg-accent/[0.05] p-4 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck
              size={14}
              className="text-accent"
              strokeWidth={1.75}
            />
            <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
              {t('admin.moderationPanel')}
            </span>
          </div>
          <button
            type="button"
            onClick={handleAdminDelete}
            disabled={adminBusy}
            className="inline-flex items-center gap-1.5 rounded-full border border-accent/50 bg-accent/10 px-4 py-2 text-xs font-medium text-accent transition hover:bg-accent/20 disabled:opacity-40"
          >
            {adminBusy ? (
              <Loader2 size={12} className="animate-spin" />
            ) : (
              <Trash2 size={12} strokeWidth={2} />
            )}
            {t('admin.deletePost')}
          </button>
          <p className="text-[11px] text-ink-muted">
            {t('admin.deletePostHint')}
          </p>
          {adminError && (
            <p className="text-[11px] text-accent">{adminError}</p>
          )}
        </section>
      )}
    </div>
  );
}
