'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Chrome, KeyRound, Mail, UserPlus } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { PENDING_KEY } from '@/components/session-provider';

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [geminiKey, setGeminiKey] = useState('');
  const [showKeyHelp, setShowKeyHelp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (password !== password2) {
      setError('Hasła nie są takie same.');
      return;
    }
    if (password.length < 8) {
      setError('Hasło musi mieć co najmniej 8 znaków.');
      return;
    }

    setLoading(true);
    const supabase = createClient();

    if (geminiKey.trim()) {
      sessionStorage.setItem(PENDING_KEY, geminiKey.trim());
    }

    const { data, error } = await supabase.auth.signUp({ email, password });

    if (error) {
      sessionStorage.removeItem(PENDING_KEY);
      setError(error.message);
      setLoading(false);
      return;
    }

    if (data.session) {
      // Email confirmation disabled — jesteśmy od razu zalogowani
      if (geminiKey.trim()) {
        await fetch('/api/profile/gemini-key', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ apiKey: geminiKey.trim() }),
        });
        sessionStorage.removeItem(PENDING_KEY);
      }
      router.push('/stats');
      return;
    }

    setSuccess(
      'Konto utworzone. Sprawdź skrzynkę i kliknij link potwierdzający.'
    );
    setLoading(false);
  }

  async function google() {
    setError(null);
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/stats` },
    });
    if (error) setError(error.message);
  }

  return (
    <div className="mx-auto max-w-md space-y-6 py-12">
      <header className="space-y-2 text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-ink-muted">
          Atelier OS
        </p>
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">
          Utwórz konto
        </h1>
        <p className="text-sm text-ink-muted">
          Zacznij od czystej kartki.
        </p>
      </header>

      <button
        onClick={google}
        className="flex w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 py-3 text-sm text-ink transition hover:bg-surface-2"
      >
        <Chrome size={16} strokeWidth={1.75} />
        Zarejestruj się przez Google
      </button>

      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="font-mono text-[10px] uppercase tracking-[0.25em] text-ink-muted">
          lub
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <form onSubmit={onSubmit} className="space-y-4">
        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Email
          </span>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
            <Mail size={14} className="text-ink-muted" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="flex-1 bg-transparent text-sm text-ink outline-none"
              placeholder="ty@example.com"
            />
          </div>
        </label>

        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Hasło
          </span>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
            <KeyRound size={14} className="text-ink-muted" />
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="flex-1 bg-transparent text-sm text-ink outline-none"
              placeholder="min. 8 znaków"
            />
          </div>
        </label>

        <label className="block space-y-2">
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
            Powtórz hasło
          </span>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
            <KeyRound size={14} className="text-ink-muted" />
            <input
              type="password"
              required
              minLength={8}
              value={password2}
              onChange={(e) => setPassword2(e.target.value)}
              className="flex-1 bg-transparent text-sm text-ink outline-none"
            />
          </div>
        </label>

        <label className="block space-y-2">
          <span className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-ink-muted">
              Klucz Gemini API (opcjonalny)
            </span>
            <button
              type="button"
              onClick={() => setShowKeyHelp((v) => !v)}
              className="font-mono text-[10px] uppercase tracking-[0.15em] text-primary hover:underline"
            >
              {showKeyHelp ? 'ukryj' : 'jak zdobyć?'}
            </button>
          </span>
          <div className="flex items-center gap-2 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
            <KeyRound size={14} className="text-ink-muted" />
            <input
              type="password"
              value={geminiKey}
              onChange={(e) => setGeminiKey(e.target.value)}
              className="flex-1 bg-transparent text-sm text-ink outline-none"
              placeholder="AIza… (możesz dodać później w Ustawieniach)"
            />
          </div>
        </label>

        {showKeyHelp && (
          <div className="rounded-xl border border-line bg-surface-2/40 p-4 text-xs leading-relaxed text-ink-muted">
            <p className="mb-2 font-semibold text-ink">Jak zdobyć klucz Gemini API:</p>
            <ol className="list-decimal space-y-1 pl-4">
              <li>Wejdź na <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="text-primary underline underline-offset-2">aistudio.google.com/app/apikey</a></li>
              <li>Zaloguj się kontem Google.</li>
              <li>Kliknij <strong>Create API key</strong>.</li>
              <li>Skopiuj klucz (zwykle zaczyna się od <code>AIza</code>).</li>
              <li>Wklej go tutaj lub później w Ustawieniach.</li>
            </ol>
            <p className="mt-2">Klucz jest szyfrowany po stronie serwera — nigdy nie trafi do przeglądarki innego urządzenia.</p>
          </div>
        )}

        {error && <p className="text-xs text-accent">{error}</p>}
        {success && <p className="text-xs text-primary">{success}</p>}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-full bg-primary px-5 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          <UserPlus size={14} strokeWidth={2} />
          {loading ? 'Tworzę konto…' : 'Utwórz konto'}
        </button>
      </form>

      <p className="text-center text-sm text-ink-muted">
        Masz już konto?{' '}
        <Link href="/login" className="text-primary underline underline-offset-2">
          Zaloguj się
        </Link>
      </p>
    </div>
  );
}
