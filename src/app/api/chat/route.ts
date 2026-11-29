import { NextRequest, NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { SYSTEM_PROMPT } from '@/lib/defaults';
import { ChatMessage } from '@/lib/types';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const messages: ChatMessage[] = Array.isArray(body?.messages)
      ? body.messages
      : [];

    if (messages.length === 0) {
      return NextResponse.json(
        { error: 'Brak wiadomości.' },
        { status: 400 }
      );
    }

    const apiKey =
      req.headers.get('x-gemini-key') || process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            'Brak klucza Gemini. Uzupełnij go w Ustawieniach lub w .env.local (GEMINI_API_KEY).',
        },
        { status: 400 }
      );
    }

    const model =
      req.headers.get('x-gemini-model') || 'gemini-2.5-flash';

    const ai = new GoogleGenAI({ apiKey });

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const response = await ai.models.generateContent({
      model,
      contents,
      config: {
        systemInstruction: SYSTEM_PROMPT,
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
