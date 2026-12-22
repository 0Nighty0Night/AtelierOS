'use client';

import type { ReactNode } from 'react';
import { useSession } from '@/components/session-provider';

/**
 * Side strips for `StudioRail` and `FriendsRail`. Guests have no rails, so they
 * get the full width. `signedIn` comes from the session cookie and is used until
 * the session loads, so the page does not change width after the first paint.
 */
export function RailSpace({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const { user, loading } = useSession();
  return <div className={(loading ? signedIn : user) ? 'w-full xl:px-72' : 'w-full'}>{children}</div>;
}
