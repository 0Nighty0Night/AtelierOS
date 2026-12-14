/** Kolejka zapisów offline (#40): wpisy praktyki czekają w localStorage na powrót sieci. */
export const OFFLINE_QUEUE_KEY = 'atelier-os:offline-queue';
export const OFFLINE_SYNCED_EVENT = 'atelier-os:offline-synced';

export interface QueuedInsert {
  queuedAt: string;
  payload: Record<string, unknown>;
}

type Store = Pick<Storage, 'getItem' | 'setItem'>;

export function readQueue(store: Store): QueuedInsert[] {
  try {
    const parsed = JSON.parse(store.getItem(OFFLINE_QUEUE_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as QueuedInsert[]) : [];
  } catch {
    return [];
  }
}

export function enqueue(store: Store, payload: Record<string, unknown>, now = new Date()): number {
  const queue = [...readQueue(store), { queuedAt: now.toISOString(), payload }];
  store.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue));
  return queue.length;
}

/**
 * Wysyła po kolei; pierwszy błąd zatrzymuje (kolejność zachowana, reszta
 * zostaje na następną próbę). Zwraca liczbę wysłanych.
 */
export async function flushQueue(
  store: Store,
  send: (payload: Record<string, unknown>) => Promise<void>
): Promise<number> {
  const queue = readQueue(store);
  let sent = 0;
  for (const item of queue) {
    try {
      await send(item.payload);
      sent += 1;
    } catch {
      break;
    }
  }
  store.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(queue.slice(sent)));
  return sent;
}
