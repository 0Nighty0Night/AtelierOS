export type MarkdownBlock =
  | { type: 'md'; body: string }
  | { type: 'skill'; body: string }
  | { type: 'skill-update'; body: string };

const SKILL_BLOCK_RE = /```(skill-update|skill)\s*\n([\s\S]*?)```/g;

export function splitSkillBlocks(content: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let last = 0;
  let match: RegExpExecArray | null;

  SKILL_BLOCK_RE.lastIndex = 0;
  while ((match = SKILL_BLOCK_RE.exec(content)) !== null) {
    if (match.index > last) {
      blocks.push({ type: 'md', body: content.slice(last, match.index) });
    }
    const type = match[1] === 'skill-update' ? 'skill-update' : 'skill';
    blocks.push({ type, body: match[2] });
    last = SKILL_BLOCK_RE.lastIndex;
  }

  if (last < content.length) {
    blocks.push({ type: 'md', body: content.slice(last) });
  }

  return blocks.filter((b) => b.body.trim().length > 0 || b.type !== 'md');
}

export interface ParsedSkill {
  label: string;
  value: number;
}

export function parseSkillLines(raw: string): ParsedSkill[] {
  return raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [labelRaw, valueRaw] = line.split('|').map((s) => s.trim());
      const label = (labelRaw || '').trim();
      const numeric = Number.parseInt(
        (valueRaw || '').replace(/[^\d-]/g, ''),
        10
      );
      const value = Number.isFinite(numeric)
        ? Math.max(0, Math.min(100, numeric))
        : 0;
      return { label, value };
    })
    .filter((it) => it.label.length > 0);
}
