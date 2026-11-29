'use client';

import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage } from '@/lib/types';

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

  async function send() {
    if (!input.trim() || loading) return;
    const next: ChatMessage[] = [
      ...messages,
      { role: 'user', content: input.trim() },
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

  return (
    <div className="flex h-[calc(100vh-8rem)] flex-col gap-4">
      <header>
        <h1 className="font-mono text-2xl">MENTOR</h1>
        <p className="text-sm text-zinc-400">
          Zapytaj o zadanie na dziś, WIP albo pomysł.
        </p>
      </header>

      <div
        ref={scroller}
        className="flex-1 overflow-y-auto rounded-lg border border-zinc-800 bg-zinc-900/50 p-4 space-y-4"
      >
        {messages.length === 0 && (
          <p className="text-sm text-zinc-500">
            Zacznij od: „Daj zadanie na dziś".
          </p>
        )}
        {messages.map((m, i) => (
          <div key={i} className={m.role === 'user' ? 'text-right' : ''}>
            {m.role === 'user' ? (
              <div className="inline-block max-w-[85%] whitespace-pre-wrap rounded-lg bg-emerald-600/20 px-4 py-2 text-left text-sm text-emerald-100">
                {m.content}
              </div>
            ) : (
              <div className="prose prose-invert prose-sm max-w-none rounded-lg bg-zinc-800 px-4 py-3 text-sm text-zinc-100 prose-headings:font-mono prose-headings:text-emerald-300 prose-code:text-emerald-300 prose-pre:bg-zinc-950 prose-pre:text-zinc-200">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {m.content}
                </ReactMarkdown>
              </div>
            )}
          </div>
        ))}
        {loading && <div className="text-sm text-zinc-500">pisze…</div>}
      </div>

      <div className="flex gap-2">
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              send();
            }
          }}
          rows={2}
          placeholder="Napisz wiadomość… (Enter = wyślij, Shift+Enter = nowa linia)"
          className="flex-1 resize-none rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-emerald-500"
        />
        <button
          onClick={send}
          disabled={loading || !input.trim()}
          className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-zinc-950 disabled:opacity-40"
        >
          Wyślij
        </button>
      </div>
    </div>
  );
}
