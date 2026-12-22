// @vitest-environment node
import { beforeEach, expect, test, vi } from 'vitest';
import { POST } from '@/app/api/auth/email-code/route';
import { __resetRateLimitForTests } from '@/lib/rate-limit';

const generateLink = vi.hoisted(() => vi.fn());
const sendCodeEmail = vi.hoisted(() => vi.fn());
vi.mock('@/lib/supabase/admin', () => ({
  createAdminSupabaseClient: () => ({ auth: { admin: { generateLink } } }),
}));
vi.mock('@/lib/mail', () => ({ sendCodeEmail }));

const post = (body: unknown, ip = '1.1.1.1') =>
  POST(
    new Request('http://localhost/api/auth/email-code', {
      method: 'POST',
      headers: { 'cf-connecting-ip': ip },
      body: JSON.stringify(body),
    })
  );

beforeEach(() => {
  __resetRateLimitForTests();
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  generateLink.mockResolvedValue({ data: { properties: { email_otp: '482913' } }, error: null });
});

test('mails the code in the page language and never returns it', async () => {
  const res = await post({ email: ' Ola@Example.com ', language: 'pl' });
  expect(await res.json()).toEqual({ ok: true, digits: 6 });
  expect(generateLink).toHaveBeenCalledWith({ type: 'magiclink', email: 'ola@example.com' });
  expect(sendCodeEmail).toHaveBeenCalledWith('ola@example.com', '482913', 'pl');
});

test('rejects a bad address without touching accounts', async () => {
  expect((await post({ email: 'nope' })).status).toBe(400);
  expect(generateLink).not.toHaveBeenCalled();
});

test('one inbox cannot be flooded from many IPs', async () => {
  for (let i = 0; i < 3; i++) expect((await post({ email: 'a@example.com' }, `2.2.2.${i}`)).status).toBe(200);
  const res = await post({ email: 'A@example.com' }, '2.2.2.9');
  expect(res.status).toBe(429);
  expect(Number(res.headers.get('Retry-After'))).toBeGreaterThan(0);
  expect(sendCodeEmail).toHaveBeenCalledTimes(3);
});

test('one IP cannot mail many addresses', async () => {
  for (let i = 0; i < 5; i++) await post({ email: `u${i}@example.com` });
  expect((await post({ email: 'u6@example.com' })).status).toBe(429);
});

test('reports a mail failure', async () => {
  sendCodeEmail.mockRejectedValueOnce(new Error('smtp'));
  const res = await post({ email: 'a@example.com' });
  expect(res.status).toBe(502);
  expect(await res.json()).toEqual({ error: 'send_failed' });
});
