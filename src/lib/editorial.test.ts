import { describe, expect, it } from 'vitest';
import {
  EDITORIAL_KINDS,
  EDITORIAL_LANGUAGES,
  editorialKey,
  getEditorialEntry,
  isEditorialKind,
  isEditorialLanguage,
  type EditorialEntry,
  type EditorialMap,
} from './editorial';

describe('isEditorialKind', () => {
  it('akceptuje wszystkie zdefiniowane rodzaje', () => {
    expect(EDITORIAL_KINDS.length).toBeGreaterThan(0);
    for (const kind of EDITORIAL_KINDS) {
      expect(isEditorialKind(kind)).toBe(true);
    }
  });

  it('odrzuca wartości spoza listy i nie-stringi', () => {
    expect(isEditorialKind('weekly')).toBe(false);
    expect(isEditorialKind('daily-message')).toBe(false);
    expect(isEditorialKind(null)).toBe(false);
    expect(isEditorialKind(42)).toBe(false);
  });
});

describe('isEditorialLanguage', () => {
  it('akceptuje tylko pl/en', () => {
    for (const language of EDITORIAL_LANGUAGES) {
      expect(isEditorialLanguage(language)).toBe(true);
    }
    expect(isEditorialLanguage('de')).toBe(false);
    expect(isEditorialLanguage(undefined)).toBe(false);
  });
});

describe('editorialKey', () => {
  it('składa stabilny klucz kind:language', () => {
    expect(editorialKey('daily_message', 'pl')).toBe('daily_message:pl');
    expect(editorialKey('weekly_task', 'en')).toBe('weekly_task:en');
  });
});

describe('getEditorialEntry', () => {
  it('zwraca null dla pustej lub nieistniejącej mapy', () => {
    const empty: EditorialMap = new Map();
    expect(getEditorialEntry(empty, 'daily_message', 'pl')).toBeNull();
    expect(getEditorialEntry(null, 'daily_message', 'pl')).toBeNull();
    expect(getEditorialEntry(undefined, 'daily_message', 'pl')).toBeNull();
  });

  it('zwraca wpis po parze (kind, language)', () => {
    const entry: EditorialEntry = {
      kind: 'daily_message',
      language: 'pl',
      title: 'Tytuł',
      body: 'Treść',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    const map: EditorialMap = new Map([
      [editorialKey('daily_message', 'pl'), entry],
    ]);
    expect(getEditorialEntry(map, 'daily_message', 'pl')).toBe(entry);
    expect(getEditorialEntry(map, 'daily_message', 'en')).toBeNull();
    expect(getEditorialEntry(map, 'weekly_task', 'pl')).toBeNull();
  });
});
