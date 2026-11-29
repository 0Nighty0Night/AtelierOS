import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { decryptText } from '@/lib/crypto';

export type AiProvider = 'gemini' | 'groq';

export interface ServerProfile {
  ai_provider: AiProvider;
  gemini_model: string | null;
  gemini_api_key: string | null;
  groq_model: string | null;
  groq_api_key: string | null;
}

function safeDecrypt(payload: string | null): string | null {
  if (!payload) return null;
  try {
    return decryptText(payload);
  } catch {
    return null;
  }
}

export async function loadServerProfile(
  userId: string
): Promise<ServerProfile> {
  const admin = createServiceClient();
  const { data, error } = await admin
    .from('profiles')
    .select(
      'ai_provider, gemini_model, gemini_api_key_encrypted, groq_model, groq_api_key_encrypted'
    )
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) {
    return {
      ai_provider: 'gemini',
      gemini_model: null,
      gemini_api_key: null,
      groq_model: null,
      groq_api_key: null,
    };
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
  };
}
