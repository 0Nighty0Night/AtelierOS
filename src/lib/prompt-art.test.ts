import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { dailyPrompt, dayNumber } from './daily-prompt';
import { PROMPT_ART, promptArt } from './prompt-art';

describe('prompt art', () => {
  it('has one stored, credited artwork for every daily subject', () => {
    const subjects = new Set(
      Array.from(
        { length: 60 },
        (_, i) => dailyPrompt(new Date(i * 864e5), 'en').subject
      )
    );
    expect(PROMPT_ART).toHaveLength(subjects.size);
    for (const a of PROMPT_ART) {
      expect(existsSync(join(process.cwd(), 'public', a.src))).toBe(true);
      expect(a.url).toMatch(/^https:\/\//);
      expect(a.title && a.year && a.source).toBeTruthy();
    }
  });
  it('keeps subject and artwork in the same order', () => {
    const at = (iso: string) => {
      const d = new Date(iso);
      return [dailyPrompt(d, 'en').subject, promptArt(dayNumber(d)).title];
    };
    expect(at('2026-12-22')).toEqual(['A pair of worn shoes', 'Shoes']);
    expect(at('2027-01-09')).toEqual([
      'A bicycle leaning on a wall',
      'La Chaîne Simpson',
    ]);
  });
});
