import 'server-only';

import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';
import { logServerError } from '@/lib/api-errors';
import type { ModerationNotice } from '@/lib/declaration';
import { sendDecisionEmail } from '@/lib/mail';

export const REASON_REQUIRED = 'Podaj powód decyzji (co najmniej 3 znaki).';

/** Every moderation action carries the reason shown to the author (DSA art. 17). */
export const decisionSchema = z.object({
  reason: z.string().trim().min(3).max(1000),
  ground: z.enum(['terms', 'law']).default('terms'),
});

interface Decision extends z.infer<typeof decisionSchema> {
  userId: string;
  adminId: string;
  action: ModerationNotice['action'];
  excerpt?: string | null;
}

/**
 * Stores the statement of reasons (shown in the app until read) and mails it.
 * Called after the action succeeded; a failure here is logged and never
 * reverts the moderation itself.
 */
export async function recordDecision(admin: SupabaseClient, d: Decision): Promise<void> {
  if (d.userId === d.adminId) return;
  const excerpt = d.excerpt?.trim().slice(0, 300) || null;
  const { error } = await admin.from('moderation_decisions').insert({
    user_id: d.userId,
    action: d.action,
    ground: d.ground,
    reason: d.reason,
    excerpt,
    admin_id: d.adminId,
  });
  if (error) logServerError('moderation:record', error);

  try {
    const { data } = await admin.auth.admin.getUserById(d.userId);
    if (data.user?.email) await sendDecisionEmail(data.user.email, { ...d, excerpt });
  } catch (e) {
    logServerError('moderation:mail', e);
  }
}
