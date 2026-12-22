import { createClient } from '@/lib/supabase/client';

/** Mentor chat lasts until midnight, local time of the device. */
export function startOfTodayIso(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export async function purgeOldChat(userId: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('chat_messages')
    .delete()
    .eq('user_id', userId)
    .lt('created_at', startOfTodayIso());
  if (error) console.error('[chat] purgeOldChat:', error.message);
}
