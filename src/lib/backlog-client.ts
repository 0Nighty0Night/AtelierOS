'use client';

import { createClient } from '@/lib/supabase/client';
import type { BacklogItem } from './backlog';

/**
 * CRUD dla `backlog_items` (#8).
 *
 * Klient Supabase (`createBrowserClient`) zapamiętuje sesję, więc nie
 * przekazujemy `user_id` — kolumna ma `default auth.uid()` w migracji
 * `0022_backlog.sql`. RLS i tak wymusza `user_id = auth.uid()`.
 */
export async function loadBacklogItems(): Promise<BacklogItem[]> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('backlog_items')
    .select('*')
    .order('pinned', { ascending: false })
    .order('position', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as BacklogItem[];
}

export interface CreateBacklogInput {
  title: string;
  note: string | null;
  position: number;
  pinned: boolean;
}

export async function createBacklogItem(
  input: CreateBacklogInput
): Promise<BacklogItem> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('backlog_items')
    .insert(input)
    .select()
    .single();
  if (error) throw error;
  return data as BacklogItem;
}

export type BacklogPatch = Partial<
  Pick<BacklogItem, 'title' | 'note' | 'position' | 'pinned' | 'done_at'>
>;

export async function updateBacklogItem(
  id: string,
  patch: BacklogPatch
): Promise<BacklogItem> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('backlog_items')
    .update(patch)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data as BacklogItem;
}

export async function deleteBacklogItem(id: string): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.from('backlog_items').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Zapisuje wynik `reorderPositions()`. Jeden update na wiersz —
 * równolegle, bo każdy dotyczy innego `id`. Reindeks pojedynczego bucketa
 * i tak oznacza zwykle ≤ kilkanaście wierszy.
 */
export async function applyReorder(
  updates: Array<{ id: string; position: number }>
): Promise<void> {
  if (updates.length === 0) return;
  const supabase = createClient();
  const results = await Promise.all(
    updates.map((u) =>
      supabase
        .from('backlog_items')
        .update({ position: u.position })
        .eq('id', u.id)
    )
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;
}
