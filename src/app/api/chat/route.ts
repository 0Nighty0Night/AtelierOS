import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { SYSTEM_PROMPT } from '@/lib/defaults';
import { ChatMessage, Skill } from '@/lib/types';
import {
  createServerSupabaseClient,
  createServiceClient,
} from '@/lib/supabase/server';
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
import { accountBlockResponse } from '@/lib/ban-check';
import { forbiddenIfCommunity } from '@/lib/workspace-server';
import { rateLimitResponse } from '@/lib/rate-limit-response';
import { getServerLanguage } from '@/lib/i18n/server';
import {
  LlmError,
  NETWORK_STATUS,
  callWithFallback,
  parseRetryAfter,
  statusOf,
  type FallbackLogEvent,
  type LlmAttempt,
} from '@/lib/llm-fallback';
import type { Language } from '@/lib/i18n/types';
import { CHAT_BODY_LIMIT, readJson } from '@/lib/read-json';

export const runtime = 'nodejs';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
// 2.5 Flash jest najrzadziej przeciążony — domyślny i pierwszy zapas.
const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
const DEFAULT_GROQ_MODEL = 'qwen/qwen3.8-27b';
/** Tańszy model Gemini na ten sam klucz, gdy wybrany jest przeciążony. */
const FALLBACK_GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];
/** Zapasowe modele Groq (ten sam klucz), gdy wybrany jest przeciążony lub niedostępny. */
const FALLBACK_GROQ_MODELS = ['qwen/qwen3.6-27b', 'meta-models/muse-spark-open'];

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
 * `buildSystemInstruction`, bo prompt ma teraz cztery części:
 * SYSTEM_PROMPT + instrukcja językowa + profil użytkownika + paski.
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
- Jeżeli wszystkie paski są na 0 (świeży użytkownik) – blok "skill" pokaże same 0. Twoja pierwsza ocena (np. 35) JEST już wartością bezwzględną – nie "krok pierwszy".`;
}

/**
 * OSTATECZNE przypomnienie o skali recenzji — LĄDUJE NA SAMYM KOŃCU
 * system promptu, PO bloku „AKTUALNE WARTOŚCI PASKÓW" (0-100).
 *
 * Dlaczego tu, a nie w `defaults.ts`:
 *  - LLM ma tzw. **recency bias**: ostatnia instrukcja w prompcie ma
 *    największą wagę. `buildSkillsBlock` (0-100) stoi na samym końcu,
 *    więc model tuż przed generowaniem odpowiedzi „widzi" 47, 82, 60
 *    i mimowolnie używa TEJ skali w bloku `review`.
 *  - W `defaults.ts` sekcja `review` jest już bardzo stanowcza (🚨,
 *    „ABSOLUTNY ZAKAZ”), ale stoi w środku długiego promptu — model
 *    gubi ją po kilku tysiącach tokenów, a kopiuje zapamiętaną skalę
 *    z bloku pasków, bo są ostatnie.
 *  - Empirycznie: ten sam bug był już dwa razy zgłaszany (10/10
 *    w każdej kategorii). Diagnoza modelu z bieżącej sesji brzmi
 *    dosłownie: „LLM token probability naturally gravitated toward
 *    reusing the values it had just generated for the skill-update
 *    block right above it".
 *
 * Blok jest mały (kilka linii), więc nie rozcieńcza promptu — stoi
 * dokładnie tam, gdzie model „patrzy” tuż przed odpowiedzią.
 */
function buildReviewScaleReminderBlock(): string {
  return `## 🚨 PRZYPOMNIENIE NA KONIEC — SKALA RECENZJI (1-10) 🚨

Właśnie widziałeś na końcu tego promptu wartości pasków w skali 0-100.
To INNA skala. Blok \`review <index>\` używa skali 1-10 — nie 0-100.

- Paski umiejętności (bloki \`skill\` / \`skill-update\`): 0-100 (np. 47, 82).
- Recenzja pracy (blok \`review <index>\`): 1-10 (np. 5, 7, 9).

Jeśli wpiszesz 85, 92 albo 100 w blok \`review\`, użytkownik zobaczy
10/10 we wszystkich kategoriach i uzna to za błąd aplikacji. To jest
najczęstszy błąd systemu i jest NIEDOPUSZCZALNY.

Typowa, dobra praca → 4-7 w każdej kategorii.
Doskonała praca → 8-9. Wybitna → 9-10 (rzadko).
NIGDY nie dawaj 10 w każdej kategorii równocześnie.`;
}

/**
 * Instrukcja językowa — mentor odpowiada w języku interfejsu ustawionym
 * przez użytkownika w Ustawieniach.
 *
 * Źródło prawdy: ciasteczko `atelier-os:language` zapisywane w kliencie
 * przez `I18nProvider.setLanguage` (patrz src/lib/i18n/context.tsx).
 * Route handler je odczytuje przez `getServerLanguage()`. Wartość
 * domyślna to `DEFAULT_LANGUAGE` z src/lib/i18n/types.ts (obecnie 'en').
 *
 * Dlaczego ten blok jest konieczny:
 *  - `SYSTEM_PROMPT` jest po polsku (instruction text — to nie problem
 *    sam w sobie), więc bez tego bloku model dziedziczy polszczyznę
 *    niezależnie od ustawień,
 *  - `SYSTEM_PROMPT` ma w `FORMAT ODPOWIEDZI` szablon paska statusu
 *    z `<tagline>` — ten blok dostarcza konkretny tagline i etykiety
 *    w języku docelowym.
 *
 * Identyfikatory techniczne (klucze JSON, tagi bloków, klucze kategorii)
 * zostają w oryginale — tłumaczone są tylko teksty widoczne dla
 * użytkownika.
 */
function buildLanguageBlock(language: Language): string {
  const target =
    language === 'pl'
      ? 'polskim (Polish, pl-PL)'
      : 'angielskim (English, en-US)';
  const other = language === 'pl' ? 'angielskim' : 'polskim';

  const tagline =
    language === 'pl'
      ? 'CENTRUM ROZWOJU ARTYSTYCZNEGO'
      : 'ARTISTIC DEVELOPMENT CENTER';

  const labels =
    language === 'pl'
      ? 'STATUS SYSTEMU / TRYB / DATA / ONLINE'
      : 'SYSTEM STATUS / MODE / DATE / ONLINE';

  return `## JĘZYK ODPOWIEDZI (twarde wymaganie)

Użytkownik ustawił język interfejsu na: ${target}.
Pisz WYŁĄCZNIE w tym języku — każde słowo widoczne dla użytkownika:
nagłówki, opisy, oceny, uzasadnienia, komentarze do prac, treść bloków
"skill", "skill-update" i "review".

Pasek statusu na początku odpowiedzi (format "ATELIER OS v1.0 // ..."):
- tagline po "//" → "${tagline}"
- etykiety → ${labels}
- data → w formacie naturalnym dla tego języka (np. 24.11.2026).

- Jeśli użytkownik napisze do Ciebie w innym języku (np. po ${other}) —
  zrozum treść, ale odpowiedz po ${target}.
- Identyfikatory techniczne pozostają bez zmian: klucze JSON, nazwy pól,
  tagi bloków (\`skill\`, \`skill-update\`, \`review\`) i klucze kategorii
  (\`anatomy\`, \`pose\`, \`line\`, \`color\`, \`light\`, \`detail\`).`;
}

/**
 * Skleja cały systemowy prompt:
 *   1) stałe zasady (defaults.ts),
 *   2) instrukcja językowa (język interfejsu użytkownika),
 *   3) profil użytkownika z bazy (migracja 0021) — jedyne źródło prawdy,
 *   4) aktualne paski umiejętności (jeśli są),
 *   5) OSTATECZNE przypomnienie o skali review (1-10) — celowo po
 *      bloku pasków (0-100), bo wtedy działa recency bias.
 *
 * Instrukcja językowa ląduje blisko góry (zaraz po SYSTEM_PROMPT) —
 * model traktuje ją jak twardy warunek. Przypomnienie o review ląduje
 * na SAMYM KOŃCU — model traktuje JE NAJTWARDZIEJ z całego promptu.
 */
function buildSystemInstruction(
  skills: Skill[],
  profile: ServerProfile,
  language: Language
): string {
  const parts: string[] = [
    SYSTEM_PROMPT,
    '---',
    buildLanguageBlock(language),
    '---',
    drawingPromptFor(profile),
  ];

  const skillsBlock = buildSkillsBlock(skills);
  if (skillsBlock) {
    parts.push('---');
    parts.push(skillsBlock);
  }

  // KLUCZOWE: przypomnienie o skali review MUSI stać PO `buildSkillsBlock`
  // (0-100). Dzięki temu ostatnia instrukcja, jaką widzi model przed
  // generowaniem odpowiedzi, wprost kontrastuje 0-100 (paski) vs 1-10
  // (review). Bez tego model kopiuje skalę z bloku pasków do `review`
  // — stąd wielokrotnie zgłaszany bug „10/10 we wszystkich kategoriach”.
  parts.push('---');
  parts.push(buildReviewScaleReminderBlock());

  return parts.join('\n\n');
}

/** Treść rozmowy w formacie Gemini (obrazy jako `inlineData`). */
function toGeminiContents(messages: ChatMessage[]) {
  return messages.map((m) => {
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
}

/** Treść rozmowy w formacie OpenAI-compatible (Groq). */
function toGroqMessages(messages: ChatMessage[], systemInstruction: string): GroqMessage[] {
  const groqMessages: GroqMessage[] = [{ role: 'system', content: systemInstruction }];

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
  return groqMessages;
}

/** Jedno podejście do Gemini; błąd → `LlmError` z czystym (bez klucza) komunikatem. */
function geminiAttempt(apiKey: string, model: string, messages: ChatMessage[], systemInstruction: string): LlmAttempt {
  const ai = new GoogleGenAI({ apiKey });
  const contents = toGeminiContents(messages);
  return {
    provider: 'gemini',
    model,
    run: async (signal) => {
      try {
        const response = await ai.models.generateContent({
          model,
          contents,
          config: { systemInstruction, temperature: 0.8, abortSignal: signal },
        });
        return response.text ?? '';
      } catch (e) {
        const raw = e instanceof Error ? e.message : String(e);
        throw new LlmError(redactSecret(raw, apiKey), extractHttpStatus(e));
      }
    },
  };
}

/** Jedno podejście do Groq; `retry-after` przekazujemy do backoffu. */
function groqAttempt(apiKey: string, model: string, messages: ChatMessage[], systemInstruction: string): LlmAttempt {
  const body = JSON.stringify({
    model,
    messages: toGroqMessages(messages, systemInstruction),
    temperature: 0.8,
  });
  return {
    provider: 'groq',
    model,
    run: async (signal) => {
      let res: Response;
      try {
        res = await fetch(GROQ_ENDPOINT, {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body,
          signal,
        });
      } catch (e) {
        // Sieć / timeout — status 0, czyli przejściowy.
        const raw = e instanceof Error ? e.message : String(e);
        throw new LlmError(redactSecret(raw, apiKey), NETWORK_STATUS);
      }
      const data = (await res.json().catch(() => ({}))) as GroqResponse;
      if (!res.ok) {
        const raw = data?.error?.message ?? `Groq HTTP ${res.status} ${res.statusText}`;
        throw new LlmError(redactSecret(raw, apiKey), res.status, parseRetryAfter(res.headers.get('retry-after')));
      }
      return data?.choices?.[0]?.message?.content ?? '';
    },
  };
}

/**
 * Kolejka modeli: model użytkownika → tańszy model tego samego dostawcy →
 * drugi dostawca, jeśli użytkownik ma do niego własny klucz. Serwerowy klucz
 * Gemini (ALLOW_SERVER_GEMINI_KEY) tylko dla osób, które wybrały Gemini —
 * nie staje się po cichu zapasem dla użytkowników Groq.
 */
function buildAttempts(profile: ServerProfile, messages: ChatMessage[], systemInstruction: string) {
  const primary = profile.ai_provider === 'groq' ? 'groq' : 'gemini';
  const allowServerKey = process.env.ALLOW_SERVER_GEMINI_KEY === 'true';
  const geminiKey =
    profile.gemini_api_key || (primary === 'gemini' && allowServerKey ? process.env.GEMINI_API_KEY : undefined);
  const groqKey = profile.groq_api_key;

  const gemini: LlmAttempt[] = [];
  if (geminiKey) {
    const model = profile.gemini_model || DEFAULT_GEMINI_MODEL;
    for (const m of new Set([model, ...FALLBACK_GEMINI_MODELS])) {
      gemini.push(geminiAttempt(geminiKey, m, messages, systemInstruction));
    }
  }
  const groq: LlmAttempt[] = groqKey
    ? [...new Set([profile.groq_model || DEFAULT_GROQ_MODEL, DEFAULT_GROQ_MODEL, ...FALLBACK_GROQ_MODELS])].map((m) =>
        groqAttempt(groqKey, m, messages, systemInstruction)
      )
    : [];

  return primary === 'groq' ? { primary: groq, rest: gemini } : { primary: gemini, rest: groq };
}

/** Log bez kluczy i bez treści rozmowy — tylko model, status i decyzja. */
function logFallback(event: FallbackLogEvent) {
  if (event.type === 'answered' && event.fallbacks === 0) return;
  console.warn('[api/chat] llm', JSON.stringify(event));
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

    // Wariant Community nie korzysta z AI (plan §10.1, §13).
    const db = createServiceClient();
    const blocked = await accountBlockResponse(db, user.id, { adultsOnly: true });
    if (blocked) return blocked;
    const notForCommunity = await forbiddenIfCommunity(db, user.id);
    if (notForCommunity) return notForCommunity;

    const limitResult = checkRateLimit('chat', user.id);
    if (!limitResult.ok) {
      return rateLimitResponse(limitResult);
    }

    const rawBody = await readJson(req, CHAT_BODY_LIMIT);
    const parsed = chatRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json({ error: INVALID_INPUT }, { status: 400 });
    }

    // Język odczytujemy z ciasteczka zapisywanego przez
    // `I18nProvider.setLanguage` — to jedno źródło prawdy spójne z SSR
    // (patrz `RootLayout` i `generateMetadata`). Klient nie musi
    // przekazywać języka w body; jeśli ciasteczko jest puste, wracamy
    // do `DEFAULT_LANGUAGE` z src/lib/i18n/types.ts.
    const language = await getServerLanguage();

    const profile = await loadServerProfile(user.id);
    const messages = parsed.data.messages as ChatMessage[];
    const skills = sanitizeSkills(parsed.data.skills);

    const systemInstruction = buildSystemInstruction(skills, profile, language);
    const { primary, rest } = buildAttempts(profile, messages, systemInstruction);
    if (primary.length === 0) {
      return NextResponse.json({ error: AI_MISSING_KEY }, { status: 400 });
    }

    try {
      const result = await callWithFallback([...primary, ...rest], { log: logFallback });
      return NextResponse.json({ text: result.text });
    } catch (e) {
      logServerError('api/chat:llm', e instanceof Error ? e : new Error(String(e)));
      const mapped = mapAiStatusToHttp(statusOf(e));
      return NextResponse.json({ error: mapped.message }, { status: mapped.status });
    }
  } catch (e) {
    logServerError('api/chat:POST', e);
    return NextResponse.json({ error: GENERIC_ERROR }, { status: 500 });
  }
}
