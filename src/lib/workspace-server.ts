import { NextResponse } from 'next/server';
import type { createServiceClient } from '@/lib/supabase/server';
import { isWorkspaceMode, type WorkspaceMode } from '@/lib/workspace';

/** Wariant konta czytany przez service_role. `null` = jeszcze nie wybrał. */
export async function getWorkspaceMode(
  admin: ReturnType<typeof createServiceClient>,
  userId: string
): Promise<WorkspaceMode | null> {
  const { data } = await admin
    .from('profiles')
    .select('workspace_mode')
    .eq('id', userId)
    .maybeSingle();
  return isWorkspaceMode(data?.workspace_mode) ? data.workspace_mode : null;
}

/** 403 dla funkcji mentora AI w wariancie Community (plan §10.1, §13). */
export async function forbiddenIfCommunity(
  admin: ReturnType<typeof createServiceClient>,
  userId: string
): Promise<NextResponse | null> {
  if ((await getWorkspaceMode(admin, userId)) !== 'community') return null;
  return NextResponse.json(
    { error: 'Ten wariant Atelier OS nie korzysta z mentora AI.' },
    { status: 403 }
  );
}
