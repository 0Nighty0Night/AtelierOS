/**
 * Wspólne szkielety ładowania dla wszystkich modułów. Każdy `loading.tsx`
 * w drzewie `app/` renderuje jedną z tych wariantów — dzięki temu wyglądają
 * spójnie (ten sam shimmer, ten sam rytm pulsowania z `globals.css`).
 *
 * To Server Component (bez `use client`) — treść i tak jest w pełni statyczna.
 */

export type PageSkeletonVariant =
  | 'stats'
  | 'feed'
  | 'chat'
  | 'gallery'
  | 'profile'
  | 'settings'
  | 'post'
  | 'newWork';

function Line({ className = '' }: { className?: string }) {
  return <div className={`skeleton h-3 ${className}`} />;
}

function Header({ eyebrow = false }: { eyebrow?: boolean }) {
  return (
    <header className="space-y-3">
      {eyebrow && <Line className="w-24" />}
      <div className="skeleton h-10 w-3/4 max-w-sm rounded-xl" />
      <Line className="w-full max-w-md" />
    </header>
  );
}

function StatsSkeleton() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-40 w-full rounded-3xl" />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton h-32 rounded-3xl" />
        ))}
      </div>
      <div className="rounded-3xl border border-line bg-surface/60 p-6 sm:p-8">
        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-4">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="skeleton h-4 rounded-full" />
            ))}
          </div>
          <div className="skeleton h-[340px] rounded-3xl" />
        </div>
      </div>
    </div>
  );
}

function FeedSkeleton() {
  return (
    <div className="space-y-6">
      <Header eyebrow />
      <div className="flex gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="skeleton h-6 w-20 rounded-full" />
        ))}
      </div>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="overflow-hidden rounded-3xl border border-line bg-surface/70"
        >
          <div className="flex items-center gap-3 px-4 py-3">
            <div className="skeleton h-9 w-9 rounded-full" />
            <div className="space-y-1.5">
              <div className="skeleton h-3 w-24" />
              <div className="skeleton h-2 w-12" />
            </div>
          </div>
          <div className="skeleton aspect-square w-full rounded-none" />
          <div className="space-y-2 p-4">
            <div className="skeleton h-3 w-2/3" />
            <div className="skeleton h-3 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ChatSkeleton() {
  return (
    <div className="flex h-[calc(100dvh-9rem)] flex-col gap-4 sm:h-[calc(100dvh-13rem)]">
      <div className="space-y-2">
        <div className="skeleton h-3 w-24" />
        <div className="skeleton h-10 w-40 rounded-xl" />
      </div>
      <div className="flex-1 space-y-3 overflow-hidden rounded-3xl border border-line bg-surface/60 p-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className={`skeleton h-14 rounded-2xl ${
              i % 2 === 0 ? 'ml-auto w-2/3' : 'w-1/2'
            }`}
          />
        ))}
      </div>
      <div className="skeleton h-12 rounded-3xl" />
    </div>
  );
}

function GallerySkeleton() {
  return (
    <div className="space-y-6">
      <Header eyebrow />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="skeleton aspect-square rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

function ProfileSkeleton() {
  return (
    <div className="space-y-6">
      <div className="skeleton h-48 w-full rounded-3xl" />
      <div className="flex items-center gap-4">
        <div className="skeleton h-20 w-20 rounded-full" />
        <div className="space-y-2">
          <div className="skeleton h-5 w-40" />
          <div className="skeleton h-3 w-60" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="skeleton aspect-square rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

function SettingsSkeleton() {
  return (
    <div className="space-y-6">
      <Header eyebrow />
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="space-y-3 rounded-3xl border border-line bg-surface/60 p-6 sm:p-8"
        >
          <div className="skeleton h-6 w-40" />
          <div className="skeleton h-10 w-full rounded-xl" />
          <div className="skeleton h-10 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

function PostSkeleton() {
  return (
    <div className="space-y-4">
      <div className="skeleton h-3 w-32" />
      <div className="overflow-hidden rounded-3xl border border-line bg-surface/70">
        <div className="flex items-center gap-3 px-4 py-3">
          <div className="skeleton h-9 w-9 rounded-full" />
          <div className="space-y-1.5">
            <div className="skeleton h-3 w-24" />
            <div className="skeleton h-2 w-12" />
          </div>
        </div>
        <div className="skeleton aspect-square w-full rounded-none" />
        <div className="space-y-2 p-4">
          <div className="skeleton h-3 w-2/3" />
          <div className="skeleton h-3 w-1/3" />
        </div>
      </div>
    </div>
  );
}

function NewWorkSkeleton() {
  return (
    <div className="space-y-6">
      <Header eyebrow />
      <div className="skeleton mx-auto aspect-square w-full max-w-md rounded-2xl" />
      <div className="skeleton h-24 w-full rounded-2xl" />
    </div>
  );
}

export function PageSkeleton({ variant }: { variant: PageSkeletonVariant }) {
  switch (variant) {
    case 'stats':
      return <StatsSkeleton />;
    case 'feed':
      return <FeedSkeleton />;
    case 'chat':
      return <ChatSkeleton />;
    case 'gallery':
      return <GallerySkeleton />;
    case 'profile':
      return <ProfileSkeleton />;
    case 'settings':
      return <SettingsSkeleton />;
    case 'post':
      return <PostSkeleton />;
    case 'newWork':
      return <NewWorkSkeleton />;
  }
}
