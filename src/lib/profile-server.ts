import 'server-only';
import { createServiceClient } from '@/lib/supabase/server';
import { decryptText } from '@/lib/crypto';

export interface ServerProfile {
  gemini_model: string | null;
  gemini_api_key: string | null;
}

export async function loadServerProfile(userId: string): Promise<ServerProfile> {
  const admin = createServiceClient();
  const { data, error } = await admin
    .from('profiles')
    .select('gemini_model, gemini_api_key_encrypted')
    .eq('id', userId)
    .single();

  if (error || !data) return { gemini_model: null, gemini_api_key: null };

  let key: string | null = null;
  if (data.gemini_api_key_encrypted) {
    try {
      key = decryptText(data.gemini_api_key_encrypted);
    } catch {
      key = null;
    }
  }
  return { gemini_model: data.gemini_model, gemini_api_key: key };
}
