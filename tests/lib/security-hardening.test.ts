import { describe, it, expect } from 'vitest';
import { clientIp } from '@/lib/rate-limit';
import { isAllowedPushEndpoint, pushSubscriptionSchema } from '@/lib/push';
import { isCrossSiteMutation } from '@/lib/csrf';
import { hasImageSignature, isSafeImageDataUrl } from '@/lib/image-data-url';
import { SECURITY_HEADERS } from '@/lib/security-headers';
import { createMessageSchema, createGalleryImageBodySchema } from '@/lib/schemas';
import { createEntryBodySchema } from '@/lib/contests';

const req = (headers: Record<string, string>) => new Request('https://app.test/api/x', { headers });

const b64 = (bytes: number[], pad = 24) =>
  Buffer.from([...bytes, ...new Array(pad).fill(0)]).toString('base64');
const PNG = `data:image/png;base64,${b64([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])}`;
const JPEG = `data:image/jpeg;base64,${b64([0xff, 0xd8, 0xff, 0xe0])}`;
const WEBP = `data:image/webp;base64,${b64([...Buffer.from('RIFF'), 0, 0, 0, 0, ...Buffer.from('WEBP')])}`;
const GIF = `data:image/gif;base64,${b64([...Buffer.from('GIF89a')])}`;
const HTML_AS_PNG = `data:image/png;base64,${Buffer.from('<html><script>alert(1)</script></html>').toString('base64')}`;

describe('clientIp', () => {
  it('prefers CF-Connecting-IP over a forged X-Forwarded-For', () => {
    expect(clientIp(req({ 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '1.2.3.4' }))).toBe('203.0.113.7');
  });

  it('ignores the caller-controlled first X-Forwarded-For hop', () => {
    expect(clientIp(req({ 'x-forwarded-for': '6.6.6.6, 203.0.113.9' }))).toBe('203.0.113.9');
  });

  it('falls back to X-Real-IP and then to a constant', () => {
    expect(clientIp(req({ 'x-real-ip': '198.51.100.1' }))).toBe('198.51.100.1');
    expect(clientIp(req({}))).toBe('unknown');
  });
});

describe('push endpoint allowlist (SSRF)', () => {
  it.each([
    'https://fcm.googleapis.com/fcm/send/abc',
    'https://updates.push.services.mozilla.com/wpush/v2/abc',
    'https://web.push.apple.com/QX',
    'https://wns2-db5p.notify.windows.com/w/?token=1',
  ])('accepts %s', (url) => {
    expect(isAllowedPushEndpoint(url)).toBe(true);
  });

  it.each([
    'https://169.254.169.254/latest/meta-data',
    'https://localhost/admin',
    'https://fcm.googleapis.com.evil.test/x',
    'https://evil.test/fcm.googleapis.com',
    'https://user:pass@fcm.googleapis.com/x',
    'https://fcm.googleapis.com:8443/x',
    'http://fcm.googleapis.com/x',
    'not a url',
  ])('rejects %s', (url) => {
    expect(isAllowedPushEndpoint(url)).toBe(false);
  });

  it('is enforced by the subscription schema', () => {
    const keys = { p256dh: 'k', auth: 'a' };
    expect(pushSubscriptionSchema.safeParse({ endpoint: 'https://10.0.0.1/x', keys }).success).toBe(false);
    expect(
      pushSubscriptionSchema.safeParse({ endpoint: 'https://fcm.googleapis.com/fcm/send/x', keys }).success
    ).toBe(true);
  });
});

describe('isCrossSiteMutation (CSRF)', () => {
  const APP = 'https://atelier.example';
  const check = (method: string, pathname: string, headers: Record<string, string>) =>
    isCrossSiteMutation({ method, pathname, headers: new Headers(headers) }, APP);

  it('blocks a POST from a foreign origin', () => {
    expect(check('POST', '/api/posts', { origin: 'https://evil.test', host: 'atelier.example' })).toBe(true);
  });

  it('blocks Sec-Fetch-Site: cross-site even without Origin', () => {
    expect(check('DELETE', '/api/thoughts', { 'sec-fetch-site': 'cross-site' })).toBe(true);
  });

  it('blocks the opaque "null" origin', () => {
    expect(check('POST', '/api/posts', { origin: 'null' })).toBe(true);
  });

  it('allows same-origin requests (configured URL or request host)', () => {
    expect(check('POST', '/api/posts', { origin: APP })).toBe(false);
    expect(
      check('POST', '/api/posts', { origin: 'http://localhost:3000', host: 'localhost:3000' })
    ).toBe(false);
  });

  it('ignores safe methods, non-API paths and non-browser clients', () => {
    expect(check('GET', '/api/posts', { origin: 'https://evil.test' })).toBe(false);
    expect(check('POST', '/login', { origin: 'https://evil.test' })).toBe(false);
    expect(check('POST', '/api/posts', {})).toBe(false);
  });
});

describe('image data URL signature check', () => {
  it('accepts real PNG, JPEG, WebP and GIF payloads', () => {
    for (const url of [PNG, JPEG, WEBP, GIF]) expect(isSafeImageDataUrl(url)).toBe(true);
  });

  it('accepts a real image under the wrong image label', () => {
    expect(isSafeImageDataUrl(JPEG.replace('image/jpeg', 'image/png'))).toBe(true);
  });

  it('rejects non-image bytes labelled as an image', () => {
    expect(isSafeImageDataUrl(HTML_AS_PNG)).toBe(false);
    expect(isSafeImageDataUrl('data:image/png;base64,AAAAAAAAAAAAAAAAAAAA')).toBe(false);
  });

  it('rejects malformed base64 and foreign MIME types', () => {
    expect(isSafeImageDataUrl(`${PNG}<script>`)).toBe(false);
    expect(isSafeImageDataUrl(PNG.replace('image/png', 'image/svg+xml'))).toBe(false);
    expect(isSafeImageDataUrl(PNG.replace('image/png', 'text/html'))).toBe(false);
  });

  it('signature helper handles short input', () => {
    expect(hasImageSignature(new Uint8Array([0xff, 0xd8]))).toBe(false);
  });

  it('is enforced by the upload schemas', () => {
    const id = '00000000-0000-4000-8000-000000000000';
    expect(createMessageSchema.safeParse({ to: id, imageData: HTML_AS_PNG }).success).toBe(false);
    expect(createMessageSchema.safeParse({ to: id, imageData: PNG }).success).toBe(true);
    expect(createGalleryImageBodySchema.safeParse({ name: 'x', dataUrl: HTML_AS_PNG }).success).toBe(false);
    expect(createEntryBodySchema.safeParse({ title: 'Entry', imageData: HTML_AS_PNG }).success).toBe(false);
    expect(createEntryBodySchema.safeParse({ title: 'Entry', imageData: WEBP }).success).toBe(true);
  });
});

describe('security headers', () => {
  const get = (key: string) => SECURITY_HEADERS.find((h) => h.key === key)?.value;

  it('blocks framing and MIME sniffing and pins HTTPS', () => {
    expect(get('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(get('X-Frame-Options')).toBe('DENY');
    expect(get('X-Content-Type-Options')).toBe('nosniff');
    expect(get('Strict-Transport-Security')).toMatch(/max-age=\d{7,}/);
  });

  it('keeps the camera available to the app itself', () => {
    expect(get('Permissions-Policy')).toContain('camera=(self)');
  });
});
