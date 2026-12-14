import { generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { pushSubscriptionSchema, vapidAuthHeader, vapidFromEnv } from './push';

function keys() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = privateKey.export({ format: 'jwk' });
  const pub = Buffer.concat([Buffer.from([4]), Buffer.from(jwk.x!, 'base64url'), Buffer.from(jwk.y!, 'base64url')]);
  return { publicKey, vapid: { publicKey: pub.toString('base64url'), privateKey: jwk.d!, subject: 'mailto:a@b.c' } };
}

describe('push', () => {
  it('podpis VAPID da się zweryfikować kluczem publicznym', () => {
    const { publicKey, vapid } = keys();
    const h = vapidAuthHeader('https://push.example.com/abc', vapid, 1_700_000_000_000);
    const jwt = h.match(/t=([^,]+),/)![1];
    const [hd, cl, sig] = jwt.split('.');
    expect(JSON.parse(Buffer.from(cl, 'base64url').toString()).aud).toBe('https://push.example.com');
    expect(verify('sha256', Buffer.from(`${hd}.${cl}`), { key: publicKey, dsaEncoding: 'ieee-p1363' }, Buffer.from(sig, 'base64url'))).toBe(true);
    expect(h.endsWith(`k=${vapid.publicKey}`)).toBe(true);
  });
  it('subskrypcja: tylko https i komplet kluczy', () => {
    const ok = { endpoint: 'https://fcm.googleapis.com/x', keys: { p256dh: 'a', auth: 'b' } };
    expect(pushSubscriptionSchema.safeParse(ok).success).toBe(true);
    expect(pushSubscriptionSchema.safeParse({ ...ok, endpoint: 'http://x.pl/a' }).success).toBe(false);
    expect(pushSubscriptionSchema.safeParse({ endpoint: ok.endpoint, keys: { p256dh: 'a' } }).success).toBe(false);
  });
  it('bez kluczy w env push jest wyłączony', () => {
    expect(vapidFromEnv({} as NodeJS.ProcessEnv)).toBeNull();
  });
});
