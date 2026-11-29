'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, MessageCircle, User } from 'lucide-react';
import { PostCard } from '@/components/post-card';
import { PostRecord, loadPost } from '@/lib/community-client';

export default function PostPage() {
  const params = useParams<{ id: string }>();
  const postId = params?.id;

  const [post, setPost] = useState<PostRecord | null>(null);
  const [loaded, setLoaded] = useState(false);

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
    return <div className="text-sm text-ink-muted">Ładowanie posta…</div>;
  }

  if (!post) {
    return (
      <div className="space-y-4">
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> Społeczność
        </Link>
        <p className="text-sm text-ink-muted">
          Nie znaleziono posta — mógł zostać usunięty.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <header className="space-y-2">
        <Link
          href="/community"
          className="inline-flex items-center gap-1.5 text-sm text-ink-muted hover:text-ink"
        >
          <ArrowLeft size={14} strokeWidth={1.75} /> Społeczność
        </Link>
        <p className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          <MessageCircle size={12} strokeWidth={1.75} />
          Post · komentarze
        </p>
        <p className="text-sm text-ink-muted">
          Autor:{' '}
          <Link
            href={`/u/${post.user_id}`}
            className="inline-flex items-center gap-1 text-ink transition hover:text-primary"
          >
            <User size={12} strokeWidth={1.75} />
            {post.author.display_name ?? 'Artysta'}
          </Link>
        </p>
      </header>

      <PostCard post={post} defaultCommentsOpen />
    </div>
  );
}
