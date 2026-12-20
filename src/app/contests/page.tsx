import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase/server';
import { isAdminUser, optionalUserId } from '@/lib/contests-server';
import Archive from './archive';

export const dynamic = 'force-dynamic';

export default async function ContestIndex() {
  const db = createServiceClient();
  const { data, error } = await db
    .from('contests')
    .select('id')
    .neq('status', 'draft')
    .limit(1);
  if (error) throw new Error('Contest list unavailable');
  if (!data.length && !(await isAdminUser(db, await optionalUserId())))
    notFound();
  return <Archive />;
}
