'use client';

import { useEffect, useState } from 'react';

const KEY_STORAGE = 'atelier-os:api-key';
const MODEL_STORAGE = 'atelier-os:model';

export default function SettingsPage() {
  const [key, setKey] = useState('');
  const [model, setModel] = useState('gemini-2.5-flash');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setKey(localStorage.getItem(KEY_STORAGE) ?? '');
    setModel(localStorage.getItem(MODEL_STORAGE) ?? 'gemini-2.5-flash');
  }, []);

  function save() {
    localStorage.setItem(KEY_STORAGE, key);
    localStorage.setItem(MODEL_STORAGE, model);
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  }

  return (
    <div className="max-w-xl space-y-6">
      <header>
        <h1 className="font-mono text-2xl">USTAWIENIA</h1>
        <p className="text-sm text-zinc-400">
          Klucz Gemini trzymany lokalnie w przeglądarce (tylko prototyp).
        </p>
      </header>

      <div className="space-y-4 rounded-lg border border-zinc-800 bg-zinc-900/50 p-6">
        <label className="block space-y-1">
          <span className="text-xs uppercase tracking-wider text-zinc-500">
            Gemini API Key
          </span>
          <input
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder="AIza…"
            className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs uppercase tracking-wider text-zinc-500">
            Model
          </span>
          <select
            value={model}
            onChange={(e) => setModel(e.target.value)}
            className="w-full rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-emerald-500"
          >
            <option value="gemini-2.5-flash">gemini-2.5-flash</option>
            <option value="gemini-2.5-pro">gemini-2.5-pro</option>
            <option value="gemini-2.0-flash">gemini-2.0-flash</option>
          </select>
        </label>

        <button
          onClick={save}
          className="rounded-md bg-emerald-500 px-4 py-2 text-sm font-medium text-zinc-950"
        >
          {saved ? 'Zapisano ✓' : 'Zapisz'}
        </button>
      </div>
    </div>
  );
}
