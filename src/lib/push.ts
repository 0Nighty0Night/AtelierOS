import { createPrivateKey, sign } from 'node:crypto';
import { z } from 'zod';

/**
 * Hosts of the browser push services we accept subscriptions for.
 *
 * The server POSTs to the stored endpoint, so an arbitrary https URL turned
 * `/api/push/subscribe` into a blind SSRF primitive (requests from the
 * server to internal or third-party hosts). Real browsers only ever hand
 * out endpoints on these services.
 */
const PUSH_HOST_EXACT = new Set([
  'fcm.googleapis.com', // Chrome, Edge (Chromium), Opera, Brave, Samsung
  'updates.push.services.mozilla.com', // Firefox
  'web.push.apple.com', // Safari (macOS 13+, iOS 16.4+)
]);
const PUSH_HOST_SUFFIXES = ['.notify.windows.com', '.push.apple.com'];

export function isAllowedPushEndpoint(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:' || url.username || url.password) return false;
  if (url.port && url.port !== '443') return false;
  const host = url.hostname.toLowerCase();
  return PUSH_HOST_EXACT.has(host) || PUSH_HOST_SUFFIXES.some((suffix) => host.endsWith(suffix));
}

/** Web Push (#39) bez zależności: puste powiadomienie + nagłówek VAPID (ES256). */
export const pushSubscriptionSchema = z.object({
  endpoint: z
    .string()
    .url()
    .startsWith('https://')
    .max(1000)
    .refine(isAllowedPushEndpoint, 'unsupported push service'),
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
        // Rows stored before the allowlist existed are re-checked here, and
        // redirects are not followed, so a push service cannot bounce the
        // request to another host.
        if (!isAllowedPushEndpoint(endpoint)) return;
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { Authorization: vapidAuthHeader(endpoint, vapid), TTL: '86400', 'Content-Length': '0' },
          redirect: 'manual',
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
