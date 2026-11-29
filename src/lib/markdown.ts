export type MarkdownBlock =
  | { type: 'md'; body: string }
  | { type: 'skill'; body: string }
  | { type: 'skill-update'; body: string }
  | { type: 'review'; index: number; body: string };

const BLOCK_RE = /```(?:(review)\s+(\d+)|(skill-update|skill))\s*\n([\s\S]*?)```/g;

export function splitSkillBlocks(content: string): MarkdownBlock[] {
  const blocks: MarkdownBlock[] = [];
  let last = 0;
  let match: RegExpExecArray | null;

  BLOCK_RE.lastIndex = 0;
  while ((match = BLOCK_RE.exec(content)) !== null) {
    if (match.index > last) {
      blocks.push({ type: 'md', body: content.slice(last, match.index) });
    }
    if (match[1] === 'review') {
      blocks.push({
        type: 'review',
        index: Number.parseInt(match[2] ?? '0', 10),
        body: match[4],
      });
    } else {
      const type = match[3] === 'skill-update' ? 'skill-update' : 'skill';
      blocks.push({ type, body: match[4] });
    }
    last = BLOCK_RE.lastIndex;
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

export interface ParsedReview {
  header: string;
  scores: Array<{ label: string; value: number }>;
}

export function parseReviewBody(body: string): ParsedReview {
  const lines = body
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return { header: '', scores: [] };

  const header = lines[0].replace(/^#+\s*/, '').trim();

  const scores: Array<{ label: string; value: number }> = [];
  for (let i = 1; i < lines.length; i++) {
    const parts = lines[i].split('|').map((s) => s.trim());
    if (parts.length < 2) continue;
    const label = parts[0].replace(/^[*-]\s*/, '').trim();
    if (!label) continue;
    const num = Number.parseInt(parts[1].replace(/[^\d-]/g, ''), 10);
    if (!Number.isFinite(num)) continue;
    scores.push({ label, value: Math.max(0, Math.min(10, num)) });
  }

  return { header, scores };
}
