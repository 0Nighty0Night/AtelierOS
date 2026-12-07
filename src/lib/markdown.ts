import type { SkillKey } from './types';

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
      // UWAGA: wcześniejszy regex `[^\d-]` WYCINAŁ kropkę dziesiętną,
      // przez co "8.5" trafiało do parsera jako "85" (czyli 8.5% lądowało
      // jako 85% na pasku). Zachowujemy kropkę i parsujemy jako float —
      // zaokrąglenie do całkowitej robimy dopiero w `Math.round`.
      const numeric = Number.parseFloat(
        (valueRaw || '').replace(/[^\d.-]/g, '')
      );
      const value = Number.isFinite(numeric)
        ? Math.max(0, Math.min(100, Math.round(numeric)))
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
    // Jak w `parseSkillLines` — zachowujemy kropkę i parsujemy jako float.
    const num = Number.parseFloat(parts[1].replace(/[^\d.-]/g, ''));
    if (!Number.isFinite(num)) continue;

    /*
     * Reskalujemy wartości spoza skali 1-10.
     *
     * Historia błędów (dwa różne, oba potwierdzone w produkcji):
     *
     *  1. `Math.max(0, Math.min(10, num))` — każda wartość >10 stawała się
     *     10. Model (kopiując skalę z bloku `skill-update` powyżej) pisał
     *     85, 92, 100, a aplikacja pokazywała "10/10 w każdej kategorii".
     *
     *  2. `Math.round(num / 10)` — poprawka poprzedniego, ale nadal
     *     zaokrąglała wartości 95-99 W GÓRĘ do 10. Model dalej pisał 95+,
     *     więc użytkownik dalej widział 10/10 wszędzie.
     *
     * Teraz: `Math.floor(num / 10)` dla wartości >10:
     *   • 100  → 10  (pełna setka = 10/10, OK),
     *   • 95-99 → 9   (model "myślał 9.5", dostaje 9 — nie 10),
     *   • 90    → 9,
     *   • 85    → 8,
     *   • 50    → 5,
     *   • 30    → 3.
     * Wartości 1-10 (poprawna skala) zostawiamy z `Math.round` — tam
     * zaokrąglenie naturalne (5.5 → 6) nie kumuluje niczego na 10.
     */
    let value: number;
    if (num > 10) {
      value = Math.floor(num / 10);
    } else {
      value = Math.round(num);
    }
    value = Math.max(1, Math.min(10, value));

    scores.push({ label, value });
  }

  return { header, scores };
}

/**
 * Mapowanie polskich nazw kategorii (DOKŁADNIE tych, które wymusza
 * `SYSTEM_PROMPT` w `src/lib/defaults.ts`) na wewnętrzne klucze
 * `SkillKey` z i18n.
 *
 * AI zawsze zwraca surowe polskie nazwy w blokach `review`, `skill` i
 * `skill-update` — bo prompt zamyka je w schemacie („Nazwy DOKŁADNIE: …”).
 * To jest celowe: parser i mapowanie w bazie są stabilne, a tłumaczenie
 * robimy dopiero na wyświetlaniu (`t(skillLabelKey(key))`). Dzięki temu
 * użytkownik z ustawionym angielskim widzi „Anatomy & proportions”, ale
 * bloki AI, klucze JSON i aktualizacje pasków się nie zmieniają.
 *
 * Klucze mapy są lowercase — porównujemy po `label.toLowerCase()` (z
 * `trim()`), więc wystarczy jedno miejsce, w którym pilnujemy dokładnej
 * polskiej pisowni: sama mapa.
 *
 * Gdyby `SYSTEM_PROMPT` kiedyś przeszedł na klucze zamiast nazw, tę mapę
 * trzeba zaktualizować razem z parserem; wtedy `skillKeyFromLabel`
 * zacznie zwracać `null` i komponenty spadną do surowego labela (nie
 * wybuchną, ale i nie przetłumaczą).
 */
const SKILL_LABEL_TO_KEY: Record<string, SkillKey> = {
  'anatomia i proporcje': 'anatomy',
  'poza, ruch i gest': 'pose',
  'linia i cleanup': 'line',
  'kolor i klimat': 'color',
  'światłocień i bryła': 'light',
  'detal, ubiór i styl': 'detail',
};

/**
 * Zamienia polską nazwę kategorii (tej z odpowiedzi AI) na stabilny
 * `SkillKey`. Zwraca `null` dla nierozpoznanych — wywołujący powinni wtedy
 * pokazać raw label (fallback bezpieczniejszy niż wyświetlenie samego
 * klucza).
 */
export function skillKeyFromLabel(label: string): SkillKey | null {
  return SKILL_LABEL_TO_KEY[label.trim().toLowerCase()] ?? null;
}
