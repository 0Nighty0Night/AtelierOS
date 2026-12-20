import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import {
  isAdminUser,
  loadContest,
  optionalUserId,
} from '@/lib/contests-server';
import Exhibition from './exhibition';

export const dynamic = 'force-dynamic';
export default async function ContestPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const db = createServiceClient();
  const admin = await isAdminUser(db, await optionalUserId());
  if (!(await loadContest(db, slug, admin))) notFound();
  return <Exhibition key={slug} slug={slug} />;
}
