import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { decryptText } from '@/lib/crypto';
import {
  DrawingProfile,
  EMPTY_DRAWING_PROFILE,
  buildDrawingProfilePrompt,
  sanitizeDrawingProfile,
} from '@/lib/drawing-profile';

export type AiProvider = 'gemini' | 'groq';

export interface ServerProfile {
  ai_provider: AiProvider;
  gemini_model: string | null;
  gemini_api_key: string | null;
  groq_model: string | null;
  groq_api_key: string | null;
  /** Profil rysunku (migracja 0021) — jedyne źródło prawdy o użytkowniku. */
  drawing: DrawingProfile;
}

const SELECT_AI =
  'ai_provider, gemini_model, gemini_api_key_encrypted, groq_model, groq_api_key_encrypted';

/** Migracja 0021 — profil rysunku. */
const SELECT_AI_WITH_DRAWING =
  SELECT_AI +
  ', drawing_media, drawing_subjects, drawing_style, drawing_style_notes, ' +
  'drawing_experience, drawing_goals, drawing_profile_completed_at';

function safeDecrypt(payload: string | null): string | null {
  if (!payload) return null;
  try {
    return decryptText(payload);
  } catch {
    return null;
  }
}

function toStringArray(value: unknown): string[] {
  return Array.isArray(value) ? (value as string[]) : [];
}

function emptyServerProfile(): ServerProfile {
  return {
    ai_provider: 'gemini',
    gemini_model: null,
    gemini_api_key: null,
    groq_model: null,
    groq_api_key: null,
    drawing: { ...EMPTY_DRAWING_PROFILE },
  };
}

/** Czy błąd to brakująca kolumna (baza bez migracji 0021)? */
function isMissingColumnError(message: string): boolean {
  return (
    /Could not find the '?[\w]+'? column/i.test(message) ||
    /column .* does not exist/i.test(message) ||
    /column `?[\w]+`? of relation/i.test(message) ||
    (message.includes('column') && message.includes('schema cache'))
  );
}

export async function loadServerProfile(
  userId: string
): Promise<ServerProfile> {
  const admin = createServiceClient();

  let data: Record<string, unknown> | null = null;
  let error: { message: string } | null = null;

  // Najpierw pełny SELECT (z profilem rysunku), potem — na starej bazie —
  // sam blok AI.
  for (const columns of [SELECT_AI_WITH_DRAWING, SELECT_AI]) {
    const res = await admin
      .from('profiles')
      .select(columns)
      .eq('id', userId)
      .maybeSingle();

    data = (res.data as Record<string, unknown> | null) ?? null;
    error = res.error ?? null;

    if (!error) break;
    if (!isMissingColumnError(error.message)) break;

    console.warn(
      '[profile-server] brak kolumn profilu rysunku (0021), używam SELECT bez nich.'
    );
  }

  if (error || !data) {
    return emptyServerProfile();
  }

  const provider: AiProvider =
    data.ai_provider === 'groq' ? 'groq' : 'gemini';

  return {
    ai_provider: provider,
    gemini_model: (data.gemini_model as string | null) ?? null,
    gemini_api_key: safeDecrypt(
      (data.gemini_api_key_encrypted as string | null) ?? null
    ),
    groq_model: (data.groq_model as string | null) ?? null,
    groq_api_key: safeDecrypt(
      (data.groq_api_key_encrypted as string | null) ?? null
    ),
    drawing: sanitizeDrawingProfile({
      media: toStringArray(data.drawing_media),
      subjects: toStringArray(data.drawing_subjects),
      style: (data.drawing_style as string | null) ?? null,
      styleNotes: (data.drawing_style_notes as string | null) ?? null,
      experience: (data.drawing_experience as string | null) ?? null,
      goals: toStringArray(data.drawing_goals),
      completed: !!data.drawing_profile_completed_at,
    }),
  };
}

/**
 * Gotowy fragment systemowego promptu. Używaj go w trasie mentora zamiast
 * jakiegokolwiek zaszytego opisu „kim jest użytkownik”:
 *
 *   const profile = await loadServerProfile(user.id);
 *   const systemPrompt = [SYSTEM_PROMPT, drawingPromptFor(profile)].join('\n\n');
 */
export function drawingPromptFor(profile: ServerProfile): string {
  return buildDrawingProfilePrompt(profile.drawing);
}

export type { DrawingProfile };
