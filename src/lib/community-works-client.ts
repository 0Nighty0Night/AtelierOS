import type {
  CommunityWork,
  CommunityWorkDetail,
  RatingDraft,
  WorkStatus,
} from '@/lib/community-works';

/** Błąd API z komunikatem serwera (do pokazania w UI). */
export class CritiqueApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

async function call<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: init?.body ? { 'Content-Type': 'application/json' } : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new CritiqueApiError(data?.error ?? String(res.status), res.status);
  return data as T;
}

export function fetchWorks(params: {
  before?: string | null;
  medium?: string | null;
  userId?: string;
  sort?: 'new' | 'week';
}) {
  const q = new URLSearchParams();
  if (params.before) q.set('before', params.before);
  if (params.medium) q.set('medium', params.medium);
  if (params.userId) q.set('user_id', params.userId);
  if (params.sort) q.set('sort', params.sort);
  return call<{ works: CommunityWork[]; nextBefore?: string | null }>(
    `/api/community/works?${q}`
  );
}

export const fetchWork = (id: string) =>
  call<{ work: CommunityWorkDetail }>(`/api/community/works/${id}`).then((r) => r.work);

export const publishWork = (body: {
  galleryItemId: string;
  caption: string;
  medium: string | null;
  open: boolean;
}) =>
  call<{ id: string }>('/api/community/works', {
    method: 'POST',
    body: JSON.stringify(body),
  }).then((r) => r.id);

export const rateWork = (
  id: string,
  scores: RatingDraft,
  critique: { strengths: string; toConsider: string }
) =>
  call<{ ok: true }>(`/api/community/works/${id}/rate`, {
    method: 'POST',
    body: JSON.stringify({ ...scores, ...critique }),
  });

export const setWorkStatus = (id: string, status: WorkStatus) =>
  call<{ status: WorkStatus }>(`/api/community/works/${id}/status`, {
    method: 'POST',
    body: JSON.stringify({ status }),
  });

/** Nowe zdjęcie → galeria (`POST /api/gallery`) → id do udostępnienia. */
export const uploadToGallery = (name: string, dataUrl: string) =>
  call<{ item: { id: string } }>('/api/gallery', {
    method: 'POST',
    body: JSON.stringify({ name, dataUrl }),
  }).then((r) => r.item.id);
