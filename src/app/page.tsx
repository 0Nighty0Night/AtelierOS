'use client';

import { ContestBanner } from '@/components/contest-banner';
import { MemberHome } from '@/components/member-home';
import { Landing } from '@/components/landing';
import { useSession } from '@/components/session-provider';

export default function Home() {
  const { user, loading, workspaceMode } = useSession();
  if (loading) return <div className="min-h-[60vh]" />;
  return (
    <>
      <ContestBanner />
      {user ? <MemberHome mode={workspaceMode ?? 'mentor'} /> : <Landing />}
    </>
  );
}
