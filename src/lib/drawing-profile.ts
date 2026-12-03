/**
 * Profil rysunku użytkownika — jedno źródło prawdy.
 *
 * Prompt mentora wcześniej zakładał profil autora aplikacji (rysunek cyfrowy /
 * styl anime / alt-aesthetic). Teraz każde konto ma własny profil: pochodzi
 * z onboardingu przy pierwszym wejściu do mentora i można go zmienić w każdej
 * chwili w Ustawieniach.
 *
 * Plik jest celowo „czysty” (bez supabase, bez 'server-only'), żeby mogły go
 * importować zarówno komponenty klienckie, jak i trasa API mentora.
 */

import type { TranslationKey } from '@/lib/i18n/dictionaries/en';

export const DRAWING_MAX_MEDIA = 8;
export const DRAWING_MAX_SUBJECTS = 8;
export const DRAWING_MAX_GOALS = 4;
export const DRAWING_MAX_STYLE_NOTES = 280;

export const DRAWING_MEDIA_IDS = [
  'graphite',
  'charcoal',
  'colorPencils',
  'markers',
  'inkPen',
  'digital',
  'watercolor',
  'gouache',
  'acrylic',
  'oil',
  'softPastel',
  'oilPastel',
  'airbrush',
  'crayon',
  'mixedMedia',
  'pixelArt',
  'threeD',
  'collage',
] as const;
export type DrawingMediumId = (typeof DRAWING_MEDIA_IDS)[number];

export const DRAWING_SUBJECT_IDS = [
  'characters',
  'portraits',
  'fullBody',
  'expressions',
  'clothing',
  'animals',
  'creatures',
  'environments',
  'props',
  'mechs',
  'vehicles',
  'comics',
  'storyboards',
  'conceptArt',
  'stillLife',
  'fanart',
] as const;
export type DrawingSubjectId = (typeof DRAWING_SUBJECT_IDS)[number];

export const DRAWING_STYLE_IDS = [
  'anime',
  'manga',
  'chibi',
  'webtoon',
  'semiRealism',
  'realism',
  'cartoon',
  'comicBook',
  'graphicNovel',
  'painterly',
  'conceptArtStyle',
  'stylized3d',
  'flatVector',
  'pixelStyle',
  'inkSketch',
  'other',
] as const;
export type DrawingStyleId = (typeof DRAWING_STYLE_IDS)[number];

export const DRAWING_EXPERIENCE_IDS = [
  'beginner',
  'intermediate',
  'advanced',
  'professional',
] as const;
export type DrawingExperienceId = (typeof DRAWING_EXPERIENCE_IDS)[number];

export const DRAWING_GOAL_IDS = [
  'fundamentals',
  'anatomy',
  'color',
  'composition',
  'speed',
  'personalStyle',
  'comics',
  'portfolio',
] as const;
export type DrawingGoalId = (typeof DRAWING_GOAL_IDS)[number];

export type DrawingGroup =
  | 'media'
  | 'subjects'
  | 'style'
  | 'experience'
  | 'goals';

export interface DrawingProfile {
  media: string[];
  subjects: string[];
  style: string | null;
  styleNotes: string | null;
  experience: string | null;
  goals: string[];
  /** true, gdy użytkownik przeszedł onboarding (w bazie: completed_at != null). */
  completed: boolean;
}

export const EMPTY_DRAWING_PROFILE: DrawingProfile = {
  media: [],
  subjects: [],
  style: null,
  styleNotes: null,
  experience: null,
  goals: [],
  completed: false,
};

/**
 * Klucz i18n dla etykiety opcji, np. drawingOptionKey('style', 'anime') →
 * 'drawingProfile.style.anime'.
 */
export function drawingOptionKey(
  group: DrawingGroup,
  id: string
): TranslationKey {
  return `drawingProfile.${group}.${id}` as unknown as TranslationKey;
}

export function drawingIdsForGroup(group: DrawingGroup): readonly string[] {
  switch (group) {
    case 'media':
      return DRAWING_MEDIA_IDS;
    case 'subjects':
      return DRAWING_SUBJECT_IDS;
    case 'style':
      return DRAWING_STYLE_IDS;
    case 'experience':
      return DRAWING_EXPERIENCE_IDS;
    case 'goals':
      return DRAWING_GOAL_IDS;
  }
}

function cleanStringArray(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return [];
  const out: string[] = [];
  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const v = raw.trim();
    if (!v || out.includes(v)) continue;
    out.push(v);
    if (out.length >= max) break;
  }
  return out;
}

function cleanNullable(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const v = value.trim();
  return v ? v : null;
}

/** Normalizuje to, co przyszło z formularza, do bezpiecznego kształtu. */
export function sanitizeDrawingProfile(
  input: Partial<DrawingProfile>
): DrawingProfile {
  return {
    media: cleanStringArray(input.media, DRAWING_MAX_MEDIA),
    subjects: cleanStringArray(input.subjects, DRAWING_MAX_SUBJECTS),
    style: cleanNullable(input.style),
    styleNotes:
      cleanNullable(input.styleNotes)?.slice(0, DRAWING_MAX_STYLE_NOTES) ??
      null,
    experience: cleanNullable(input.experience),
    goals: cleanStringArray(input.goals, DRAWING_MAX_GOALS),
    completed: input.completed === true,
  };
}

export function isDrawingProfileEmpty(profile: DrawingProfile): boolean {
  return (
    profile.media.length === 0 &&
    profile.subjects.length === 0 &&
    !profile.style &&
    !profile.styleNotes &&
    !profile.experience &&
    profile.goals.length === 0
  );
}

/**
 * Fragment systemowego promptu mentora zbudowany WYŁĄCZNIE z profilu
 * użytkownika. To jest jedno źródło prawdy o tym, kim jest rysownik.
 */
export function buildDrawingProfilePrompt(profile: DrawingProfile): string {
  if (isDrawingProfileEmpty(profile)) {
    return [
      'DRAWING PROFILE: the user has not filled in a drawing profile.',
      'Do not assume their medium, style, subject matter, skill level, influences or any personal preference.',
      'If any of it matters for your answer, ask one short question instead of guessing.',
    ].join('\n');
  }

  const lines: string[] = [
    'DRAWING PROFILE (provided by the user — the only source of truth about their practice):',
  ];

  if (profile.media.length) lines.push(`- Mediums: ${profile.media.join(', ')}`);
  if (profile.subjects.length)
    lines.push(`- Subjects: ${profile.subjects.join(', ')}`);
  if (profile.style) lines.push(`- Style: ${profile.style}`);
  if (profile.styleNotes) lines.push(`- Style notes: ${profile.styleNotes}`);
  if (profile.experience) lines.push(`- Experience: ${profile.experience}`);
  if (profile.goals.length)
    lines.push(`- Wants to improve: ${profile.goals.join(', ')}`);

  lines.push(
    '',
    'Rules:',
    '- Base every review, task and suggestion on this profile.',
    '- Never assume any other medium, style, fandom, skill level or personal preference.',
    '- If a field is missing, ask the user instead of inventing it.',
    '- Write your answer in the language the user writes in.'
  );

  return lines.join('\n');
}
