import { createPrivateKey, sign } from 'node:crypto';
import { z } from 'zod';

/** Web Push (#39) bez zależności: puste powiadomienie + nagłówek VAPID (ES256). */
export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().startsWith('https://').max(1000),
  keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }),
});

const b64u = (b: Buffer | string) => Buffer.from(b).toString('base64url');

export interface Vapid {
  publicKey: string; // base64url, 65 bajtów (punkt nieskompresowany)
  privateKey: string; // base64url, 32 bajty (d)
  subject: string; // mailto: lub https:
}

export function vapidFromEnv(env: NodeJS.ProcessEnv = process.env): Vapid | null {
  const publicKey = env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const privateKey = env.VAPID_PRIVATE_KEY;
  const subject = env.VAPID_SUBJECT;
  return publicKey && privateKey && subject ? { publicKey, privateKey, subject } : null;
}

/** Nagłówek `Authorization: vapid t=<jwt>, k=<klucz publiczny>` dla danego endpointu. */
export function vapidAuthHeader(endpoint: string, vapid: Vapid, now = Date.now()): string {
  const aud = new URL(endpoint).origin;
  const header = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const claims = b64u(JSON.stringify({ aud, exp: Math.floor(now / 1000) + 12 * 3600, sub: vapid.subject }));
  const pub = Buffer.from(vapid.publicKey, 'base64url');
  const key = createPrivateKey({
    format: 'jwk',
    key: { kty: 'EC', crv: 'P-256', d: vapid.privateKey, x: b64u(pub.subarray(1, 33)), y: b64u(pub.subarray(33, 65)) },
  });
  const signature = sign('sha256', Buffer.from(`${header}.${claims}`), { key, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${header}.${claims}.${b64u(signature)}, k=${vapid.publicKey}`;
}

interface Sub {
  endpoint: string;
}

/**
 * Wysyła puste powiadomienie do każdej subskrypcji użytkownika. Martwe
 * endpointy (404/410) usuwa. Best-effort: nigdy nie rzuca — push nie może
 * wywrócić komentarza.
 */
export async function notifyUserPush(
  admin: { from: (t: string) => any }, // eslint-disable-line @typescript-eslint/no-explicit-any
  userId: string
): Promise<void> {
  try {
    const vapid = vapidFromEnv();
    if (!vapid) return;
    const { data } = await admin.from('push_subscriptions').select('endpoint').eq('user_id', userId).limit(10);
    await Promise.all(
      ((data ?? []) as Sub[]).map(async ({ endpoint }) => {
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { Authorization: vapidAuthHeader(endpoint, vapid), TTL: '86400', 'Content-Length': '0' },
          signal: AbortSignal.timeout(5000),
        }).catch(() => null);
        if (res && (res.status === 404 || res.status === 410)) {
          await admin.from('push_subscriptions').delete().eq('endpoint', endpoint);
        }
      })
    );
  } catch {
    /* push jest dodatkiem */
  }
}
