import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { SYSTEM_PROMPT } from '@/lib/defaults';
import { ChatMessage, Skill } from '@/lib/types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { loadServerProfile } from '@/lib/profile-server';

export const runtime = 'nodejs';

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

function sanitizeSkills(input: unknown): Skill[] {
  if (!Array.isArray(input)) return [];
  return input
    .filter(
      (s): s is Skill =>
        !!s &&
        typeof s === 'object' &&
        typeof (s as Skill).label === 'string' &&
        typeof (s as Skill).value === 'number'
    )
    .map((s) => ({
      key: s.key,
      label: s.label,
      value: Math.max(0, Math.min(100, Math.round(s.value))),
    }));
}

function buildSystemInstruction(skills: Skill[]): string {
  if (skills.length === 0) return SYSTEM_PROMPT;

  const lines = skills.map((s) => `${s.label}: ${s.value} / 100`).join('\n');

  return `${SYSTEM_PROMPT}

---

## AKTUALNE WARTOŚCI PASKÓW UMIEJĘTNOŚCI — STAN FAKTYCZNY

To są PRAWDZIWE, aktualne wartości pasków widoczne teraz na stronie głównej aplikacji użytkownika:

${lines}

ZASADA: powyższe wartości to JEDYNE źródło prawdy o stanie pasków.
- Gdy emitujesz blok "skill" (podgląd) – użyj DOKŁADNIE tych wartości.
- Gdy emitujesz blok "skill-update" (aktualizacja) – wychodź od tych wartości i stosuj zasady delty z promptu (+1..+5 za progres, -2..-5 za regres).
- Jeżeli wszystkie paski są na 0 (świeży użytkownik) – blok "skill" pokaże same 0.`;
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Nie zalogowany.' }, { status: 401 });
    }

    const profile = await loadServerProfile(user.id);
    const apiKey = profile.gemini_api_key || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Brak klucza Gemini. Dodaj go w Ustawieniach.' },
        { status: 400 }
      );
    }

    const model = profile.gemini_model || 'gemini-3.8-flash';

    const body = await req.json();
    const messages: ChatMessage[] = Array.isArray(body?.messages)
      ? body.messages
      : [];
    const skills = sanitizeSkills(body?.skills);

    if (messages.length === 0) {
      return NextResponse.json({ error: 'Brak wiadomości.' }, { status: 400 });
    }

    const ai = new GoogleGenAI({ apiKey });

    const contents = messages.map((m) => {
      const parts: GeminiPart[] = [];

      if (m.role === 'assistant') {
        parts.push({ text: m.content });
      } else {
        if (Array.isArray(m.images) && m.images.length > 0) {
          for (const img of m.images) {
            if (!img?.mimeType || !img?.dataBase64) continue;
            parts.push({
              inlineData: { mimeType: img.mimeType, data: img.dataBase64 },
            });
          }
        }
        parts.push({ text: m.content || '(załącznik bez opisu)' });
      }

      return {
        role: m.role === 'assistant' ? 'model' : 'user',
        parts,
      };
    });

    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: buildSystemInstruction(skills),
        temperature: 0.8,
      },
    });

    const text = response.text ?? '';
    return NextResponse.json({ text });
  } catch (e: unknown) {
    const message = e instanceof Error ? e.message : 'Nieznany błąd';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
