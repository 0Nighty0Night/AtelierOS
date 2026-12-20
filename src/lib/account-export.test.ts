import { describe, expect, it } from 'vitest';
import {
  EXPORT_SOURCES,
  emailConfirms,
  exportFilename,
  matchFilter,
  omitColumns,
} from './account-export';

const UID = '11111111-2222-3333-4444-555555555555';

describe('EXPORT_SOURCES', () => {
  it('nie oddaje zaszyfrowanych kluczy AI ani danych administracji', () => {
    const profile = EXPORT_SOURCES.find((s) => s.table === 'profiles');
    expect(profile?.omit).toEqual(
      expect.arrayContaining(['gemini_api_key_encrypted', 'groq_api_key_encrypted', 'banned_by'])
    );
    const tables = EXPORT_SOURCES.map((s) => s.table);
    for (const hidden of ['push_subscriptions', 'bans', 'admin_notes', 'admin_actions']) {
      expect(tables).not.toContain(hidden);
    }
  });

  it('ma unikalne klucze i niepuste dopasowanie oraz kolejność', () => {
    const keys = EXPORT_SOURCES.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const s of EXPORT_SOURCES) {
      expect(s.match.length).toBeGreaterThan(0);
      expect(s.order.length).toBeGreaterThan(0);
    }
  });
});

describe('matchFilter', () => {
  it('składa filtr or dla jednej i wielu kolumn', () => {
    expect(matchFilter(['user_id'], UID)).toBe(`user_id.eq.${UID}`);
    expect(matchFilter(['sender_id', 'recipient_id'], UID)).toBe(
      `sender_id.eq.${UID},recipient_id.eq.${UID}`
    );
  });
});

describe('omitColumns', () => {
  it('usuwa wskazane kolumny i nie zmienia wejścia', () => {
    const row = { id: 1, gemini_api_key_encrypted: 'x', bio: 'b' };
    expect(omitColumns(row, ['gemini_api_key_encrypted'])).toEqual({ id: 1, bio: 'b' });
    expect(row.gemini_api_key_encrypted).toBe('x');
    expect(omitColumns(row, undefined)).toEqual(row);
  });
});

describe('exportFilename', () => {
  it('używa daty UTC', () => {
    expect(exportFilename(new Date('2026-12-20T23:30:00Z'))).toBe('atelieros-export-2026-12-20.json');
  });
});

describe('emailConfirms', () => {
  it('pasuje bez wielkości liter i spacji', () => {
    expect(emailConfirms('  Ala@Example.com ', 'ala@example.com')).toBe(true);
  });

  it('odrzuca inny, pusty adres i konto bez adresu', () => {
    expect(emailConfirms('ola@example.com', 'ala@example.com')).toBe(false);
    expect(emailConfirms('', 'ala@example.com')).toBe(false);
    expect(emailConfirms('ala@example.com', null)).toBe(false);
  });
});
