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
