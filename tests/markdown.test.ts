import { describe, it, expect } from 'vitest';
import { splitSkillBlocks, parseSkillLines } from '@/lib/markdown';

describe('splitSkillBlocks', () => {
  it('zwraca jeden blok markdown gdy brak skill', () => {
    const out = splitSkillBlocks('Cześć **świecie**');
    expect(out).toHaveLength(1);
    expect(out[0].type).toBe('md');
  });

  it('rozdziela blok skill od markdownu', () => {
    const src = 'Wstęp\n\n```skill\nAnatomia | 25\nPoza | 30\n```\n\nKoniec';
    const out = splitSkillBlocks(src);
    expect(out.map((b) => b.type)).toEqual(['md', 'skill', 'md']);
    expect(out[1].body).toContain('Anatomia | 25');
  });

  it('rozdziela blok skill-update od markdownu', () => {
    const src = 'Wstęp\n\n```skill-update\nAnatomia | 32\n```\n\nKoniec';
    const out = splitSkillBlocks(src);
    expect(out.map((b) => b.type)).toEqual(['md', 'skill-update', 'md']);
    expect(out[1].body).toContain('Anatomia | 32');
  });

  it('miesza skill i skill-update w jednej odpowiedzi', () => {
    const src =
      '```skill\nA | 10\n```\n\nopis\n\n```skill-update\nA | 15\n```';
    const types = splitSkillBlocks(src).map((b) => b.type);
    expect(types).toEqual(['skill', 'md', 'skill-update']);
  });
});

describe('parseSkillLines', () => {
  it('parsuje linie z wartościami', () => {
    const out = parseSkillLines('Anatomia | 25\nLinia | 35');
    expect(out).toEqual([
      { label: 'Anatomia', value: 25 },
      { label: 'Linia', value: 35 },
    ]);
  });

  it('przycina wartości do 0-100', () => {
    const out = parseSkillLines('A | 200\nB | -5');
    expect(out[0].value).toBe(100);
    expect(out[1].value).toBe(0);
  });

  it('pomija puste linie', () => {
    const out = parseSkillLines('\n\nAnatomia | 25\n\n');
    expect(out).toHaveLength(1);
  });
});
