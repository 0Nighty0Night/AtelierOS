'use client';

import { createClient } from '@/lib/supabase/client';
import {
  editorialKey,
  isEditorialKind,
  isEditorialLanguage,
  type EditorialEntry,
  type EditorialKind,
  type EditorialLanguage,
  type EditorialMap,
} from './editorial';

interface EditorialRow {
  kind: string;
  language: string;
  title: string | null;
  body: string;
  updated_at: string | null;
}

function describeError(message: string): string {
  if (
    /relation\s+"?public\.editorial_content"?\s+does not exist/i.test(
      message
    ) ||
    /Could not find the table\s+'?public\.editorial_content'?/i.test(message)
  ) {
    return (
      'Brak tabeli editorial_content. Wykonaj migrację ' +
      'supabase/migrations/0023_editorial.sql w Supabase → SQL Editor, ' +
      "potem select pg_notify('pgrst', 'reload schema'); i odśwież stronę. " +
      'Surowy błąd: ' +
      message
    );
  }
  if (/new row violates row-level security/i.test(message)) {
    return (
      'RLS blokuje zapis. Sprawdź politykę editorial_admin_write ' +
      '(wymaga profiles.is_admin = true). Surowy błąd: ' +
      message
    );
  }
  return message;
}

function toEntry(row: EditorialRow): EditorialEntry | null {
  if (!isEditorialKind(row.kind)) return null;
  if (!isEditorialLanguage(row.language)) return null;
  return {
    kind: row.kind,
    language: row.language,
    title: row.title,
    body: row.body,
    updatedAt: row.updated_at,
  };
}

export async function loadEditorial(): Promise<EditorialMap> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('editorial_content')
    .select('kind, language, title, body, updated_at');

  if (error) throw new Error(describeError(error.message));

  const map: EditorialMap = new Map();
  for (const row of (data as EditorialRow[] | null) ?? []) {
    const entry = toEntry(row);
    if (entry) map.set(editorialKey(entry.kind, entry.language), entry);
  }
  return map;
}

/**
 * Jeden wspólny fetch dla całej aplikacji.
 *
 * `StudioRail` renderuje się DWA razy (stały pasek na xl + szufladka na
 * telefonie), a `Home` w dodatku woła to samo przy każdym wejściu na `/`.
 * Bez cache'u każde z tych miejsc strzelałoby osobnym zapytaniem — Promise
 * trzymamy w module, więc równoległe wywołania czekają na ten sam request.
 *
 * `invalidateEditorialCache()` czyścimy po udanym zapisie/wyczyszczeniu —
 * inaczej kolejne wejście na stronę pokazałoby stare treści.
 */
let cache: Promise<EditorialMap> | null = null;

export function loadEditorialCached(): Promise<EditorialMap> {
  if (!cache) {
    cache = loadEditorial().catch((error) => {
      cache = null;
      throw error;
    });
  }
  return cache;
}

export function invalidateEditorialCache(): void {
  cache = null;
}

export async function saveEditorial(
  kind: EditorialKind,
  language: EditorialLanguage,
  title: string,
  body: string
): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Nie jesteś zalogowany.');

  const cleanTitle = title.trim();
  const cleanBody = body.trim();
  if (!cleanBody) throw new Error('Treść nie może być pusta.');

  const { error } = await supabase
    .from('editorial_content')
    .upsert(
      {
        kind,
        language,
        title: cleanTitle || null,
        body: cleanBody,
        updated_by: user.id,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'kind,language' }
    )
    .select('id');

  if (error) throw new Error(describeError(error.message));
  invalidateEditorialCache();
}

export async function clearEditorial(
  kind: EditorialKind,
  language: EditorialLanguage
): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase
    .from('editorial_content')
    .delete()
    .eq('kind', kind)
    .eq('language', language);
  if (error) throw new Error(describeError(error.message));
  invalidateEditorialCache();
}

/*
 * Re-eksport — konsumentom (admin/page.tsx, page.tsx, studio-rail.tsx)
 * wygodniej importować wszystko z jednego modułu.
 */
export { editorialKey, isEditorialKind, isEditorialLanguage };
export {
  getEditorialEntry,
  EDITORIAL_KINDS,
  EDITORIAL_LANGUAGES,
  EDITORIAL_MAX_BODY,
  EDITORIAL_MAX_TITLE,
} from './editorial';
export type { EditorialEntry, EditorialKind, EditorialLanguage, EditorialMap };
