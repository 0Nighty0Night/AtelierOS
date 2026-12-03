import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { SYSTEM_PROMPT } from '@/lib/defaults';
import { ChatMessage, Skill } from '@/lib/types';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import {
  loadServerProfile,
  drawingPromptFor,
  ServerProfile,
} from '@/lib/profile-server';
import {
  AI_MISSING_KEY,
  GENERIC_ERROR,
  INVALID_INPUT,
  extractHttpStatus,
  logServerError,
  mapAiStatusToHttp,
  redactSecret,
} from '@/lib/api-errors';
import { chatRequestSchema } from '@/lib/schemas';
import { checkRateLimit } from '@/lib/rate-limit';
import { rateLimitResponse } from '@/lib/rate-limit-response';

export const runtime = 'nodejs';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const DEFAULT_GEMINI_MODEL = 'gemini-3.8-flash';
const DEFAULT_GROQ_MODEL = 'qwen/qwen3.8-27b';

interface GeminiPart {
  text?: string;
  inlineData?: { mimeType: string; data: string };
}

interface GroqContentPartText {
  type: 'text';
  text: string;
}
interface GroqContentPartImage {
  type: 'image_url';
  image_url: { url: string };
}
type GroqContentPart = GroqContentPartText | GroqContentPartImage;

interface GroqMessage {
  role: 'system' | 'user' | 'assistant';
  content: string | GroqContentPart[];
}

interface GroqResponse {
  choices?: Array<{ message?: { content?: string } }>;
  error?: { message?: string };
}

type CallResult =
  | { ok: true; text: string }
  | { ok: false; status: number; message: string };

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

/**
 * Fragment promptu z aktualnymi paskami umiejętności. Wydzielone z
 * `buildSystemInstruction`, bo od teraz prompt ma trzy części:
 * SYSTEM_PROMPT + profil użytkownika + paski.
 */
function buildSkillsBlock(skills: Skill[]): string {
  if (skills.length === 0) return '';

  const lines = skills.map((s) => `${s.label}: ${s.value} / 100`).join('\n');

  return `## AKTUALNE WARTOŚCI PASKÓW UMIEJĘTNOŚCI — STAN FAKTYCZNY

To są PRAWDZIWE, aktualne wartości pasków widoczne teraz na stronie głównej aplikacji użytkownika. Każdy pasek = % opanowania praktykowanego stylu (0 = brak, 50 = połowa drogi, 100 = mistrzostwo w tym stylu):

${lines}

ZASADA ABSOLUTNA — przeczytaj dwa razy:
- Wartości powyżej to JEDYNE źródło prawdy o tym, GDZIE ARTYSTA JEST TERAZ. Nie są punktem wyjścia do dodawania punktów.
- Gdy emitujesz blok "skill" (podgląd) – użyj DOKŁADNIE tych wartości.
- Gdy emitujesz blok "skill-update" (aktualizacja) – TWOIM ZADANIEM JEST OCENIĆ ARTYSTĘ NA NOWO na podstawie tej konkretnej pracy i wpisać BEZWZGLĘDNY % opanowania każdej kategorii (0-100). Aplikacja NADPISZE pasek tą liczbą — nie dodaje, nie odejmuje. Pasek może się zwiększyć, zmniejszyć albo zostać bez zmian.
- NIE UŻYWAJ znaku "+" ani "-" w wartościach. Tylko liczba 0-100. Nie "43+3", nie "+4", po prostu nowa liczba (np. 47).
- Jeżeli wszystkie paski są na 0 (świeży użytkownik) – blok "skill" pokaże same 0. Twoja pierwsza ocena (np. 35) JEST już wartością bezwzględną — nie "krok pierwszy".`;
}

/**
 * Skleja cały systemowy prompt:
 *   1) stałe zasady (defaults.ts),
 *   2) profil użytkownika z bazy (migracja 0021) — jedyne źródło prawdy,
 *   3) aktualne paski umiejętności (jeśli są).
 *
 * Nic tu nie jest wstrzykiwane o konkretnym profilu — gdy profil w bazie jest
 * pusty, `drawingPromptFor` zwróci instrukcję „dopytaj zamiast zgadywać”.
 */
function buildSystemInstruction(
  skills: Skill[],
  profile: ServerProfile
): string {
  const parts: string[] = [SYSTEM_PROMPT, '---', drawingPromptFor(profile)];

  const skillsBlock = buildSkillsBlock(skills);
  if (skillsBlock) {
    parts.push('---');
    parts.push(skillsBlock);
  }

  return parts.join('\n\n');
}

async function callGemini(
  profile: ServerProfile,
  messages: ChatMessage[],
  skills: Skill[]
): Promise<CallResult> {
  const allowServerKey = process.env.ALLOW_SERVER_GEMINI_KEY === 'true';
  const apiKey =
    profile.gemini_api_key ||
    (allowServerKey ? process.env.GEMINI_API_KEY : undefined);

  if (!apiKey) {
    return { ok: false, status: 400, message: AI_MISSING_KEY };
  }

  const model = profile.gemini_model || DEFAULT_GEMINI_MODEL;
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

  try {
    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: buildSystemInstruction(skills, profile),
        temperature: 0.8,
      },
    });
    return { ok: true, text: response.text ?? '' };
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const safe = redactSecret(raw, apiKey);
    logServerError('api/chat:gemini', new Error(safe));
    const mapped = mapAiStatusToHttp(extractHttpStatus(e));
    return { ok: false, status: mapped.status, message: mapped.message };
  }
}

async function callGroq(
  profile: ServerProfile,
  messages: ChatMessage[],
  skills: Skill[]
): Promise<CallResult> {
  const apiKey = profile.groq_api_key;
  if (!apiKey) {
    return { ok: false, status: 400, message: AI_MISSING_KEY };
  }

  const model = profile.groq_model || DEFAULT_GROQ_MODEL;

  const groqMessages: GroqMessage[] = [
    { role: 'system', content: buildSystemInstruction(skills, profile) },
  ];

  for (const m of messages) {
    if (m.role === 'assistant') {
      groqMessages.push({ role: 'assistant', content: m.content });
      continue;
    }

    const hasImages = Array.isArray(m.images) && m.images.length > 0;
    if (!hasImages) {
      groqMessages.push({ role: 'user', content: m.content });
      continue;
    }

    const parts: GroqContentPart[] = [];
    if (m.content) {
      parts.push({ type: 'text', text: m.content });
    }
    for (const img of m.images ?? []) {
      if (!img?.mimeType || !img?.dataBase64) continue;
      parts.push({
        type: 'image_url',
        image_url: {
          url: `data:${img.mimeType};base64,${img.dataBase64}`,
        },
      });
    }
    if (parts.length === 0) {
      groqMessages.push({ role: 'user', content: '(załącznik bez opisu)' });
    } else {
      groqMessages.push({ role: 'user', content: parts });
    }
  }

  try {
    const res = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        messages: groqMessages,
        temperature: 0.8,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as GroqResponse;

    if (!res.ok) {
      const rawMsg =
        data?.error?.message ?? `Groq HTTP ${res.status} ${res.statusText}`;
      const safe = redactSecret(rawMsg, apiKey);
      logServerError('api/chat:groq', new Error(safe));
      const mapped = mapAiStatusToHttp(res.status);
      return { ok: false, status: mapped.status, message: mapped.message };
    }

    const text = data?.choices?.[0]?.message?.content ?? '';
    return { ok: true, text };
  } catch (e) {
    const raw = e instanceof Error ? e.message : String(e);
    const safe = redactSecret(raw, apiKey);
    logServerError('api/chat:groq', new Error(safe));
    return { ok: false, status: 500, message: GENERIC_ERROR };
  }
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

    const limitResult = checkRateLimit('chat', user.id);
    if (!limitResult.ok) {
      return rateLimitResponse(limitResult);
    }

    const rawBody = await req.json().catch(() => null);
    const parsed = chatRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
    }

    const profile = await loadServerProfile(user.id);
    const messages = parsed.data.messages as ChatMessage[];
    const skills = sanitizeSkills(parsed.data.skills);

    const result =
      profile.ai_provider === 'groq'
        ? await callGroq(profile, messages, skills)
        : await callGemini(profile, messages, skills);

    if (!result.ok) {
      return NextResponse.json(
        { error: result.message },
        { status: result.status }
      );
    }

    return NextResponse.json({ text: result.text });
  } catch (e) {
    logServerError('api/chat:POST', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
