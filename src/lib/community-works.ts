/**
 * Typy i czyste helpery krytyki rówieśniczej (plan §14) — wspólne dla
 * klienta i API. Bez importów serwerowych.
 */
import type { ScoreBarEntry } from '@/components/score-bars';
import type { SkillKey } from '@/lib/types';

/** Te same 6 wymiarów co mentor (plan §14.1), w tej kolejności. */
export const RUBRIC: readonly SkillKey[] = ['anatomy', 'pose', 'line', 'color', 'light', 'detail'];

export const RATING_CAP = 25;

export type WorkStatus = 'open' | 'closed';

/** Wiersz widoków `community_*_scores` (średnie liczy baza). */
export interface CommunityScores {
  rater_count?: number;
  avg_anatomy: number | null;
  avg_pose: number | null;
  avg_line: number | null;
  avg_color: number | null;
  avg_light: number | null;
  avg_detail: number | null;
  total_avg: number | null;
}

export interface CommunityAuthor {
  id: string;
  display_name: string | null;
  avatar_url: string | null;
}

export interface CommunityWork {
  id: string;
  user_id: string;
  caption: string;
  medium: string | null;
  status: WorkStatus;
  created_at: string;
  image: string | null;
  author: CommunityAuthor;
  scores: CommunityScores & { rater_count: number };
  /** Czy oglądający już ocenił tę pracę. */
  rated_by_me: boolean;
  /** Post w Społeczności dla tej pracy — tam są lajki, komentarze i link „Oceń”. */
  post_id: string | null;
}

export interface CommunityCritique {
  rater: CommunityAuthor;
  strengths: string | null;
  to_consider: string | null;
  created_at: string;
}

export interface CommunityWorkDetail extends CommunityWork {
  raters: CommunityAuthor[];
  critiques: CommunityCritique[];
}

export type RatingDraft = Record<SkillKey, number>;

/** Paski dla `ScoreBars` z agregatu; pusto, gdy nikt jeszcze nie ocenił. */
export function scoreEntries(scores: CommunityScores | null | undefined): ScoreBarEntry[] {
  if (!scores || scores.total_avg == null) return [];
  return RUBRIC.map((key) => ({
    key,
    label: key,
    value: Number(scores[`avg_${key}`] ?? 0),
  }));
}

/** Czy oglądający może ocenić pracę (to samo, co sprawdza trigger w bazie). */
export function canRate(work: CommunityWork, viewerId: string | null | undefined): boolean {
  return (
    !!viewerId &&
    work.user_id !== viewerId &&
    work.status === 'open' &&
    !work.rated_by_me &&
    work.scores.rater_count < RATING_CAP
  );
}

/** `7.25` → `7,3` (pl) / `7.3` (en); brak ocen → `—`. */
export function formatAverage(value: number | null | undefined, language: 'pl' | 'en'): string {
  if (value == null) return '—';
  return Number(value).toLocaleString(language === 'pl' ? 'pl-PL' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });
}
