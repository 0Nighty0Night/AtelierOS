// @vitest-environment node
import { beforeEach, describe, expect, test, vi } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import { ADULTS_ONLY, accountBlockResponse, BANNED_ERROR_MESSAGE, DECLARATION_REQUIRED, UNDERAGE_ERROR } from '@/lib/ban-check';
import { ageOn, declarationState, parseBirthDate, TERMS_VERSION } from '@/lib/declaration';
import { decisionSchema } from '@/lib/moderation';
import { __resetRateLimitForTests } from '@/lib/rate-limit';
import { readJson } from '@/lib/read-json';
import { pageCsp } from '@/lib/security-headers';
import { needsDeclaration } from '@/lib/workspace';
import { GET as getDeclaration, POST as postDeclaration } from '@/app/api/account/declaration/route';
import { POST as postDecision } from '@/app/api/account/decisions/route';
import { GET as getLegal } from '@/app/api/admin/legal/route';
import { POST as postContact } from '@/app/api/contact/route';

type Row = Record<string, unknown>;
type Result = { data: unknown; error: { code: string; message: string } | null };

/** What each table answers, and every write the code made. */
const db = vi.hoisted(() => ({
  user: null as { id: string; email: string } | null,
  answers: {} as Record<string, unknown>,
  writes: [] as { table: string; op: string; row: unknown; filters: [string, unknown][] }[],
}));

const mail = vi.hoisted(() => ({
  sendRequestReceivedEmail: vi.fn(),
  sendRequestAlert: vi.fn(),
  sendDecisionEmail: vi.fn(),
  sendRequestAnswerEmail: vi.fn(),
}));

function client() {
  return {
    auth: { getUser: async () => ({ data: { user: db.user }, error: null }) },
    from(table: string) {
      const answer = (db.answers[table] ?? { data: null, error: null }) as Result;
      const filters: [string, unknown][] = [];
      const chain: Row = {
        eq: (c: string, v: unknown) => (filters.push([c, v]), chain),
        then: (ok: (r: Result) => unknown) => Promise.resolve(answer).then(ok),
      };
      for (const m of ['select', 'is', 'order', 'limit', 'lt', 'neq', 'in']) chain[m] = () => chain;
      for (const m of ['single', 'maybeSingle']) chain[m] = async () => answer;
      for (const op of ['insert', 'upsert', 'update', 'delete']) {
        chain[op] = (row: unknown) => (db.writes.push({ table, op, row, filters }), chain);
      }
      return chain;
    },
  };
}

vi.mock('@/lib/supabase/server', () => ({
  createServerSupabaseClient: async () => client(),
  createServiceClient: () => client(),
}));
vi.mock('@/lib/supabase/admin', () => ({ createAdminSupabaseClient: () => client() }));
vi.mock('@/lib/mail', () => mail);
vi.mock('@/lib/i18n/server', () => ({ getServerLanguage: async () => 'en' }));

const ME = { id: '11111111-1111-4111-8111-111111111111', email: 'me@example.com' };
const OK_ROW = { birth_date: '1990-01-01', terms_version: TERMS_VERSION, refused_at: null };
const yearsAgo = (n: number) => `${new Date().getUTCFullYear() - n}-01-01`;
const req = (body: unknown, ip = '1.1.1.1') =>
  new Request('http://localhost/api/x', {
    method: 'POST',
    headers: { 'cf-connecting-ip': ip },
    body: JSON.stringify(body),
  });

beforeEach(() => {
  __resetRateLimitForTests();
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  db.user = null;
  db.answers = {};
  db.writes = [];
});

describe('age rules', () => {
  const now = new Date('2026-12-22T12:00:00Z');

  test('the birthday itself counts', () => {
    expect(ageOn('2010-12-22', now)).toBe(16);
    expect(ageOn('2010-12-23', now)).toBe(15);
  });

  test.each(['2026-02-30', '1899-12-31', '2027-01-01', '22.12.2000', 20001222, undefined])('rejects %s', (v) => {
    expect(parseBirthDate(v, now)).toBeNull();
  });

  test('state follows the terms version, the refusal and age 18', () => {
    expect(declarationState(null, now).status).toBe('missing');
    expect(declarationState({ ...OK_ROW, terms_version: 'old' }, now).status).toBe('reaccept');
    expect(declarationState({ ...OK_ROW, birth_date: '2009-01-01' }, now)).toEqual({ status: 'ok', adult: false });
    const refused = (refused_at: string) => ({ birth_date: null, terms_version: null, refused_at });
    expect(declarationState(refused('2026-12-22T11:00:00Z'), now).status).toBe('refused');
    expect(declarationState(refused('2026-12-21T11:00:00Z'), now).status).toBe('missing');
  });

  test('undeclared users can still read the terms, privacy policy and contact page', () => {
    for (const p of ['/terms', '/privacy', '/contact', '/onboarding/age']) expect(needsDeclaration(p, 'missing')).toBe(false);
    expect(needsDeclaration('/community', 'missing')).toBe(true);
    expect(needsDeclaration('/community', 'ok')).toBe(false);
  });
});

describe('account gate', () => {
  const gate = async (profile: unknown, declaration: unknown, adultsOnly = false) => {
    db.answers = { profiles: profile, account_declarations: declaration };
    const res = await accountBlockResponse(client() as unknown as SupabaseClient, ME.id, { adultsOnly });
    return res ? [res.status, (await res.json()).error] : null;
  };
  const fine = { data: { is_banned: false }, error: null };
  const row = (data: unknown) => ({ data, error: null });
  const broken = { data: null, error: { code: '08006', message: 'connection lost' } };

  test('lets a declared adult through', async () => {
    expect(await gate(fine, row(OK_ROW), true)).toBeNull();
  });
  test('blocks banned, undeclared, outdated and refused accounts', async () => {
    expect(await gate(row({ is_banned: true }), row(OK_ROW))).toEqual([403, BANNED_ERROR_MESSAGE]);
    expect(await gate(fine, row(null))).toEqual([403, DECLARATION_REQUIRED]);
    expect(await gate(fine, row({ ...OK_ROW, terms_version: 'old' }))).toEqual([403, DECLARATION_REQUIRED]);
    const refused = { birth_date: null, terms_version: null, refused_at: new Date().toISOString() };
    expect(await gate(fine, row(refused))).toEqual([403, UNDERAGE_ERROR]);
  });
  test('keeps minors out of AI only', async () => {
    const minor = row({ ...OK_ROW, birth_date: yearsAgo(17) });
    expect(await gate(fine, minor)).toBeNull();
    expect(await gate(fine, minor, true)).toEqual([403, ADULTS_ONLY]);
  });
  test('fails closed when the database does not answer', async () => {
    expect((await gate(broken, row(OK_ROW)))?.[0]).toBe(503);
    expect((await gate(fine, broken))?.[0]).toBe(503);
  });
});

describe('POST /api/account/declaration', () => {
  test('needs a session', async () => {
    expect((await getDeclaration()).status).toBe(401);
    expect((await postDeclaration(req({ acceptTerms: true, birthDate: '1990-01-01' }))).status).toBe(401);
  });

  test('stores the date and the accepted version', async () => {
    db.user = ME;
    const res = await postDeclaration(req({ acceptTerms: true, birthDate: '1990-01-01' }));
    expect(await res.json()).toEqual({ status: 'ok', adult: true });
    expect(db.writes[0]).toMatchObject({
      table: 'account_declarations',
      row: { user_id: ME.id, birth_date: '1990-01-01', terms_version: TERMS_VERSION },
    });
  });

  test('refuses an account below the age and keeps no date', async () => {
    db.user = ME;
    const res = await postDeclaration(req({ acceptTerms: true, birthDate: yearsAgo(12) }));
    expect(res.status).toBe(403);
    expect(db.writes).toHaveLength(1);
    expect(db.writes[0].row).toMatchObject({ birth_date: null, accepted_at: null, refused_at: expect.any(String) });
  });

  test('an accepted date cannot be replaced', async () => {
    db.user = ME;
    db.answers.account_declarations = { data: { ...OK_ROW, birth_date: yearsAgo(17) }, error: null };
    const res = await postDeclaration(req({ acceptTerms: true, birthDate: '1980-01-01' }));
    expect(await res.json()).toEqual({ status: 'ok', adult: false });
    expect(db.writes).toHaveLength(0);
  });

  test.each([
    { birthDate: '1990-01-01' },
    { acceptTerms: false, birthDate: '1990-01-01' },
    { acceptTerms: true },
    { acceptTerms: true, birthDate: '1990-01-01', user_id: 'someone-else' },
  ])('rejects %j', async (body) => {
    db.user = ME;
    expect((await postDeclaration(req(body))).status).toBe(400);
    expect(db.writes).toHaveLength(0);
  });
});

describe('POST /api/account/decisions', () => {
  const id = '22222222-2222-4222-8222-222222222222';
  test('401 without a session, 404 for a decision of someone else', async () => {
    expect((await postDecision(req({ id }))).status).toBe(401);
    db.user = ME;
    expect((await postDecision(req({ id }))).status).toBe(404);
    expect(db.writes[0].filters).toContainEqual(['user_id', ME.id]);
  });
});

describe('POST /api/contact', () => {
  const notice = {
    kind: 'content',
    category: 'copyright',
    targetUrl: '/p/1',
    message: 'This is my drawing, posted without asking.',
    name: 'Ola',
    email: 'ola@example.com',
    goodFaith: true,
  };
  beforeEach(() => {
    db.answers.legal_requests = { data: { id: 'abcdef12-0000' }, error: null };
  });

  test('works without an account and confirms receipt', async () => {
    const res = await postContact(req(notice));
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual({ ok: true, reference: 'abcdef12' });
    expect(mail.sendRequestReceivedEmail).toHaveBeenCalledWith('ola@example.com', 'abcdef12', 'en');
  });

  test('a child-safety report stays anonymous even when signed in', async () => {
    db.user = ME;
    const { name: _n, email: _e, ...rest } = notice;
    expect((await postContact(req({ ...rest, category: 'child_safety' }))).status).toBe(201);
    expect(db.writes[0].row).toMatchObject({ contact_email: null, contact_name: null, requester_id: null });
    expect(mail.sendRequestReceivedEmail).not.toHaveBeenCalled();
  });

  test.each([
    { ...notice, goodFaith: false },
    { ...notice, name: undefined },
    { ...notice, targetUrl: undefined },
    { ...notice, status: 'resolved' },
    { kind: 'complaint', message: 'No address to answer to.' },
  ])('rejects an incomplete or tampered form %#', async (body) => {
    expect((await postContact(req(body))).status).toBe(400);
    expect(db.writes).toHaveLength(0);
  });

  test('one address cannot flood the form', async () => {
    let status = 201;
    for (let i = 0; i < 30 && status === 201; i++) status = (await postContact(req(notice))).status;
    expect(status).toBe(429);
  });
});

test('the case list is closed to guests and ordinary users', async () => {
  expect((await getLegal()).status).toBe(401);
  db.user = ME;
  db.answers.profiles = { data: { is_admin: false }, error: null };
  expect((await getLegal()).status).toBe(403);
});

test('a moderation decision needs a reason', () => {
  expect(decisionSchema.safeParse({}).success).toBe(false);
  expect(decisionSchema.safeParse({ reason: '  a ' }).success).toBe(false);
  expect(decisionSchema.parse({ reason: 'Cudza praca' })).toEqual({ reason: 'Cudza praca', ground: 'terms' });
});

test('bodies over the limit are dropped, also without a content-length', async () => {
  expect(await readJson(req({ a: 1 }))).toEqual({ a: 1 });
  expect(await readJson(req('x'.repeat(100)), 50)).toBeNull();
  expect(await readJson(new Request('http://localhost', { method: 'POST', body: '{broken' }))).toBeNull();
});

test('page policy allows only scripts with the nonce', () => {
  const csp = pageCsp('abc', { supabaseUrl: 'https://db.example.com' });
  const script = csp.split('; ').find((d) => d.startsWith('script-src'));
  expect(script).toBe("script-src 'self' 'nonce-abc' 'strict-dynamic'");
  expect(csp).toContain('wss://db.example.com');
  expect(csp).toContain("frame-ancestors 'none'");
});
