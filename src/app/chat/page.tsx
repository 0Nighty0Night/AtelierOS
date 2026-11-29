'use client';

import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Sparkles } from 'lucide-react';
import { ChatMessage } from '@/lib/types';

const SUGGESTIONS = [
  'Daj zadanie na dziś',
  'Przegląd WIP',
  'Pomysł na postać',
  'Aktualizacja statystyk',
];

export default function ChatPage() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scroller.current?.scrollTo({
      top: scroller.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading]);

  async function send(override?: string) {
    const text = (override ?? input).trim();
    if (!text || loading) return;

    const next: ChatMessage[] = [
      ...messages,
      { role: 'user', content: text },
    ];
    setMessages(next);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-key': localStorage.getItem('atelier-os:api-key') ?? '',
          'x-gemini-model':
            localStorage.getItem('atelier-os:model') ?? 'gemini-2.5-flash',
        },
        body: JSON.stringify({ messages: next }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Błąd API');

      setMessages([...next, { role: 'assistant', content: data.text }]);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : 'Nieznany błąd';
      setMessages([...next, { role: 'assistant', content: `⚠️ ${msg}` }]);
    } finally {
      setLoading(false);
    }
  }

  const empty = messages.length === 0;

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-6">
      <header className="space-y-3">
        <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
          Moduł · 02
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
          Mentor
        </h1>
        <p className="max-w-xl text-sm leading-relaxed text-ink-muted">
          Twoje centrum artystyczne. Poproś o zadanie, opisz WIP albo poszukaj
          pomysłu na kolejną pracę.
        </p>
      </header>

      <div
        ref={scroller}
        className="flex-1 overflow-y-auto rounded-3xl border border-line bg-surface/70 p-5 backdrop-blur-sm sm:p-6"
      >
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center gap-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
              <Sparkles
                size={20}
                className="text-primary"
                strokeWidth={1.5}
              />
            </div>
            <div className="space-y-1">
              <p className="font-serif text-2xl text-ink">Gotów do pracy?</p>
              <p className="text-sm text-ink-muted">
                Wybierz skrót lub napisz własne pytanie.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  onClick={() => send(s)}
                  className="rounded-full border border-line bg-surface-2/60 px-4 py-1.5 text-xs text-ink-muted transition hover:border-primary/50 hover:bg-surface-2 hover:text-ink"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            {messages.map((m, i) => (
              <div
                key={i}
                className={
                  m.role === 'user'
                    ? 'flex justify-end'
                    : 'flex justify-start'
                }
              >
                {m.role === 'user' ? (
                  <div className="max-w-[85%] rounded-2xl bg-surface-2 px-4 py-2.5 text-sm text-ink">
                    {m.content}
                  </div>
                ) : (
                  <div className="md max-w-[92%] rounded-2xl bg-surface px-5 py-4 text-sm text-ink ring-1 ring-line/60">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {m.content}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="flex items-center gap-2 text-sm text-ink-muted">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary" />
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-accent [animation-delay:150ms]" />
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-primary [animation-delay:300ms]" />
                <span className="ml-2">pisze…</span>
              </div>
            )}
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="flex items-end gap-2 rounded-3xl border border-line bg-surface/70 p-2 backdrop-blur-sm transition-colors focus-within:border-primary/60"
      >
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={1}
          placeholder="Napisz wiadomość… (Enter = wyślij, Shift+Enter = nowa linia)"
          className="min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          <Send size={14} strokeWidth={2} />
          <span className="hidden sm:inline">Wyślij</span>
        </button>
      </form>
    </div>
  );
}
