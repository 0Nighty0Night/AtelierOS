import { describe, expect, it } from 'vitest';
import { VERSION } from '@/components/atoms/season-stamp';
import { peerStampText, workCardMeta } from './work-card-image';

describe('workCardMeta', () => {
  it('składa stopkę z wersji UI i roku publikacji pracy', () => {
    const meta = workCardMeta({
      caption: 'Studium dłoni',
      authorName: 'Łucja Żak',
      createdAt: '2025-03-04T10:00:00Z',
      language: 'pl',
    });
    expect(meta.stamp).toBe(`01 · ${VERSION} · 2025`);
    expect(meta.title).toBe('Studium dłoni');
    expect(meta.fileName).toBe('atelier-os-praca-lucja-zak-20250304.png');
  });

  it('bez podpisu i autora daje czytelne zastępniki', () => {
    const meta = workCardMeta({
      caption: '  ',
      authorName: null,
      createdAt: '2025-03-04T10:00:00Z',
      language: 'en',
    });
    expect(meta.title).toBe('Untitled');
    expect(meta.author).toBe('Artist');
    expect(meta.fileName).toBe('atelier-os-praca-artist-20250304.png');
  });

  it('nie wywraca się na błędnej dacie', () => {
    const meta = workCardMeta({
      caption: 'x',
      authorName: 'A',
      createdAt: 'nope',
      language: 'pl',
    });
    expect(meta.date).toBe('');
    expect(meta.fileName).toBe('atelier-os-praca-a.png');
  });
});

describe('peerStampText', () => {
  it('pieczątka mówi wprost: ocena ludzi, nie AI', () => {
    expect(peerStampText({ total: 7.456, raters: 3 }, 'pl')).toEqual({
      top: 'ATELIER OS · COMMUNITY',
      bottom: 'OCENA LUDZI · NIE AI',
      score: '7,5',
      raters: 'OCEN: 3',
    });
    expect(peerStampText({ total: 8, raters: 1 }, 'en').score).toBe('8.0');
  });
});
