'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ImagePlus,
  Images,
  Moon,
  Play,
  Power,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { ChatImage, ChatMessage } from '@/lib/types';
import { MarkdownContent } from '@/components/markdown-content';
import { GalleryPicker, GallerySelection } from '@/components/gallery-picker';
import { parseReviewBody, splitSkillBlocks } from '@/lib/markdown';
import { createClient } from '@/lib/supabase/client';
import {
  applySkillUpdateToDb,
  bumpStreakInDb,
  loadSkillsFromDb,
} from '@/lib/profile-client';
import {
  fileToResizedDataUrl,
  saveGalleryImage,
  updateGalleryReview,
} from '@/lib/community-client';
import { useStatus } from '@/components/status-provider';
import { ActivationAnimation } from '@/components/activation-animation';
import { DeactivationAnimation } from '@/components/deactivation-animation';

const SUGGESTIONS = [
  'Daj zadanie na dziś',
  'Przegląd WIP',
  'Pomysł na postać',
  'Aktualizacja statystyk',
];

const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE = 20 * 1024 * 1024;

type Attachment =
  | { kind: 'file'; file: File; previewUrl: string; mimeType: string }
  | {
      kind: 'gallery';
      galleryId: string;
      dataUrl: string;
      previewUrl: string;
      mimeType: string;
    };

interface SendOptions {
  autoGallery?: boolean;
}

function dataUrlToBase64(
  dataUrl: string
): { mimeType: string; dataBase64: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], dataBase64: match[2] };
}

function isUpdateStatsCommand(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return raw.trim().toLowerCase().includes('aktualizacja statystyk');
}

interface GalleryLoadResult {
  images: ChatImage[];
  galleryIds: Array<string | null>;
}

async function loadLatestGalleryImages(
  limit: number
): Promise<GalleryLoadResult> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { images: [], galleryIds: [] };

  const { data } = await supabase
    .from('gallery_items')
    .select('id, data_url')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })
    .limit(limit);

  const images: ChatImage[] = [];
  const galleryIds: Array<string | null> = [];
  for (const row of data ?? []) {
    const parsed = dataUrlToBase64(row.data_url as string);
    if (parsed) {
      images.push(parsed);
      galleryIds.push(row.id as string);
    }
  }
  return { images, galleryIds };
}

async function loadMessagesFromDb(): Promise<ChatMessage[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from('chat_messages')
    .select('role, content, images')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true });

  return (data ?? []).map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content ?? '',
    images: (m.images as ChatImage[] | null) ?? undefined,
  }));
}

async function insertMessageToDb(msg: ChatMessage): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  await supabase.from('chat_messages').insert({
    user_id: user.id,
    role: msg.role,
    content: msg.content,
    images: msg.images ?? null,
  });
}

async function clearChatInDb(): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;
  await supabase.from('chat_messages').delete().eq('user_id', user.id);
}

interface ReviewSlot {
  index: number;
  galleryId: string | null;
}

async function applyAssistantBlocks(
  content: string,
  slots: ReviewSlot[]
): Promise<void> {
  const blocks = splitSkillBlocks(content);
  for (const block of blocks) {
    if (block.type === 'skill-update') {
      await applySkillUpdateToDb(block.body);
    }
    if (block.type === 'review') {
      const parsed = parseReviewBody(block.body);
      const slot = slots.find((s) => s.index === block.index);
      if (slot?.galleryId) {
        await updateGalleryReview({
          id: slot.galleryId,
          header: parsed.header,
          scores: parsed.scores,
        });
      }
    }
  }
}

function ActivationPanel({
  onActivate,
  playingAnimation,
  onAnimationComplete,
}: {
  onActivate: () => void;
  playingAnimation: boolean;
  onAnimationComplete: () => void;
}) {
  return (
    <>
      {playingAnimation && (
        <ActivationAnimation onComplete={onAnimationComplete} />
      )}
      <div className="flex h-[calc(100dvh-13rem)] flex-col items-center justify-center gap-8 text-center">
        <div
          className="flex h-20 w-20 items-center justify-center rounded-full"
          style={{
            background:
              'linear-gradient(135deg, var(--c-primary), var(--c-accent))',
            boxShadow:
              '0 0 60px color-mix(in srgb, var(--c-primary) 40%, transparent)',
          }}
        >
          <Sparkles size={32} className="text-white" strokeWidth={1.4} />
        </div>
        <div className="max-w-md space-y-3">
          <p className="font-mono text-[11px] uppercase tracking-[0.35em] text-ink-muted">
            System dnia · start
          </p>
          <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
            Gotów na dzień?
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            Aktywuj dzisiejszą sesję z mentorem. W każdej chwili możesz ją
            wstrzymać (STANDBY) albo zakończyć dzień (OFF).
          </p>
        </div>
        <button
          onClick={onActivate}
          disabled={playingAnimation}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          <Play size={14} strokeWidth={2} />
          {playingAnimation ? 'Aktywuję…' : 'Aktywuj dzień'}
        </button>
      </div>
    </>
  );
}

function MentorControls({ onOff }: { onOff: () => void }) {
  const { status, setStatus } = useStatus();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === 'standby' ? (
        <button
          onClick={() => setStatus('online')}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
        >
          <Play size={12} strokeWidth={2} />
          WZNÓW
        </button>
      ) : (
        <button
          onClick={() => setStatus('standby')}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
        >
          <Moon size={12} strokeWidth={2} />
          STANDBY
        </button>
      )}
      <button
        onClick={onOff}
        className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink-muted transition hover:bg-surface-2 hover:text-ink"
      >
        <Power size={12} strokeWidth={2} />
        OFF
      </button>
    </div>
  );
}

function ChatInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPrompt = searchParams.get('prompt');
  const { status, activated, hydrated, activateToday, endDay } = useStatus();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatHydrated, setChatHydrated] = useState(false);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [playingAnimation, setPlayingAnimation] = useState(false);
  const [playingOffAnimation, setPlayingOffAnimation] = useState(false);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialSentRef = useRef(false);
  const closingRef = useRef(false);

  useEffect(() => {
    loadMessagesFromDb().then((msgs) => {
      setMessages(msgs);
      setChatHydrated(true);
    });
  }, []);

  useEffect(() => {
    scroller.current?.scrollTo({
      top: scroller.current.scrollHeight,
      behavior: 'smooth',
    });
  }, [messages, loading]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const isPaused = status !== 'online';
  const blocked = isPaused || playingOffAnimation;

  const handleActivate = useCallback(() => {
    setPlayingAnimation(true);
  }, []);

  const handleAnimationComplete = useCallback(() => {
    setPlayingAnimation(false);
    closingRef.current = false;
    activateToday();
  }, [activateToday]);

  const handleOff = useCallback(() => {
    if (playingOffAnimation) return;
    closingRef.current = true;
    setPlayingOffAnimation(true);
  }, [playingOffAnimation]);

  const handleOffAnimationComplete = useCallback(() => {
    setPlayingOffAnimation(false);
    setMessages([]);
    setInput('');
    setAttachments((prev) => {
      prev.forEach((a) => {
        if (a.kind === 'file') URL.revokeObjectURL(a.previewUrl);
      });
      return [];
    });
    setNotice(null);
    clearChatInDb();
    endDay();
    closingRef.current = false;
  }, [endDay]);

  function onFiles(files: FileList | null) {
    if (!files) return;
    const next: Attachment[] = [];
    for (const file of Array.from(files)) {
      if (!file.type.startsWith('image/')) {
        setNotice('Pomijam plik: to nie jest obraz.');
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        setNotice('Pomijam plik: przekracza 20 MB.');
        continue;
      }
      next.push({
        kind: 'file',
        file,
        previewUrl: URL.createObjectURL(file),
        mimeType: file.type,
      });
    }
    setAttachments((prev) => {
      const combined = [...prev, ...next].slice(0, MAX_IMAGES);
      const removed = [...prev, ...next].slice(MAX_IMAGES);
      removed.forEach((a) => {
        if (a.kind === 'file') URL.revokeObjectURL(a.previewUrl);
      });
      return combined;
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function onGallerySelect(items: GallerySelection[]) {
    const next: Attachment[] = [];
    for (const it of items) {
      const parsed = dataUrlToBase64(it.dataUrl);
      if (!parsed) continue;
      next.push({
        kind: 'gallery',
        galleryId: it.id,
        dataUrl: it.dataUrl,
        previewUrl: it.dataUrl,
        mimeType: parsed.mimeType,
      });
    }
    if (next.length === 0) return;
    setAttachments((prev) => {
      const combined = [...prev, ...next].slice(0, MAX_IMAGES);
      const removed = [...prev, ...next].slice(MAX_IMAGES);
      removed.forEach((a) => {
        if (a.kind === 'file') URL.revokeObjectURL(a.previewUrl);
      });
      return combined;
    });
  }

  function removeAttachment(index: number) {
    setAttachments((prev) => {
      const copy = [...prev];
      const [removed] = copy.splice(index, 1);
      if (removed?.kind === 'file') URL.revokeObjectURL(removed.previewUrl);
      return copy;
    });
  }

  async function send(override?: string, opts?: SendOptions) {
    if (status !== 'online' || closingRef.current) return;
    const text = (override ?? input).trim();
    const hasPending = attachments.length > 0;
    if ((!text && !hasPending && !opts?.autoGallery) || loading) return;

    setLoading(true);
    const pending = attachments;

    try {
      const images: ChatImage[] = [];
      const slots: ReviewSlot[] = [];

      for (let i = 0; i < pending.length; i++) {
        const a = pending[i];
        if (a.kind === 'file') {
          const dataUrl = await fileToResizedDataUrl(a.file, 1400, 0.85);
          const parsed = dataUrlToBase64(dataUrl);
          if (!parsed) continue;
          images.push(parsed);
          slots.push({ index: images.length - 1, galleryId: null });
          const saved = await saveGalleryImage({
            name: a.file.name,
            dataUrl,
          });
          if (saved) {
            slots[slots.length - 1].galleryId = saved.id;
          }
        } else if (a.kind === 'gallery') {
          const parsed = dataUrlToBase64(a.dataUrl);
          if (!parsed) continue;
          images.push(parsed);
          slots.push({ index: images.length - 1, galleryId: a.galleryId });
        }
      }

      if (opts?.autoGallery && images.length === 0) {
        setNotice('Dołączam ostatnie prace z galerii do oceny…');
        const auto = await loadLatestGalleryImages(MAX_IMAGES);
        if (closingRef.current) return;
        if (auto.images.length === 0) {
          setNotice(
            'Brak prac w galerii — oceniam tylko na podstawie pasków.'
          );
        } else {
          auto.images.forEach((img, idx) => {
            images.push(img);
            slots.push({
              index: images.length - 1,
              galleryId: auto.galleryIds[idx] ?? null,
            });
          });
        }
      }

      if (closingRef.current) return;

      if (pending.length > 0) bumpStreakInDb();

      const userMsg: ChatMessage = {
        role: 'user',
        content: text || (images.length > 0 ? '(ocena prac z galerii)' : ''),
        images: images.length > 0 ? images : undefined,
      };

      const next: ChatMessage[] = [...messages, userMsg];

      setMessages(next);
      setInput('');
      setAttachments([]);
      pending.forEach((a) => {
        if (a.kind === 'file') URL.revokeObjectURL(a.previewUrl);
      });

      await insertMessageToDb(userMsg);

      const skills = await loadSkillsFromDb();

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: next, skills }),
      });

      if (closingRef.current) return;

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? 'Błąd API');

      if (closingRef.current) return;

      const assistantText = data.text ?? '';
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: assistantText,
      };

      await applyAssistantBlocks(assistantText, slots);
      await insertMessageToDb(assistantMsg);

      if (closingRef.current) return;

      setMessages([...next, assistantMsg]);
    } catch (e: unknown) {
      if (closingRef.current) return;
      const msg = e instanceof Error ? e.message : 'Nieznany błąd';
      const errMsg: ChatMessage = {
        role: 'assistant',
        content: `⚠️ ${msg}`,
      };
      setMessages((prev) => [...prev, errMsg]);
      insertMessageToDb(errMsg);
    } finally {
      setLoading(false);
    }
  }

  function sendSuggestion(s: string) {
    if (isUpdateStatsCommand(s)) {
      send(s, { autoGallery: true });
    } else {
      send(s);
    }
  }

  useEffect(() => {
    if (initialSentRef.current) return;
    if (!initialPrompt) return;
    if (!activated) return;
    initialSentRef.current = true;
    const autoGallery = isUpdateStatsCommand(initialPrompt);
    router.replace('/chat');
    send(initialPrompt, { autoGallery });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt, activated]);

  if (!hydrated) {
    return <div className="text-sm text-ink-muted">Ładowanie…</div>;
  }

  if (!activated) {
    return (
      <ActivationPanel
        onActivate={handleActivate}
        playingAnimation={playingAnimation}
        onAnimationComplete={handleAnimationComplete}
      />
    );
  }

  const empty = messages.length === 0 && !loading;

  return (
    <>
      {playingOffAnimation && (
        <DeactivationAnimation onComplete={handleOffAnimationComplete} />
      )}

      <GalleryPicker
        open={galleryOpen}
        onClose={() => setGalleryOpen(false)}
        onSelect={onGallerySelect}
        maxSelect={MAX_IMAGES - attachments.length}
      />

      <div className="flex h-[calc(100dvh-13rem)] flex-col gap-5">
        <header className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-2">
              <p className="font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted">
                Moduł · 02
              </p>
              <h1 className="font-serif text-3xl font-medium tracking-tight text-ink sm:text-5xl">
                Mentor
              </h1>
            </div>
            <MentorControls onOff={handleOff} />
          </div>

          {status === 'standby' && (
            <div className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-ink">
              ⏸ Sesja wstrzymana — kliknij <strong>WZNÓW</strong> aby
              kontynuować.
            </div>
          )}

          <p className="hidden max-w-xl text-sm leading-relaxed text-ink-muted sm:block">
            Twoje centrum artystyczne. Poproś o zadanie, opisz WIP albo
            poszukaj pomysłu na kolejną pracę.
          </p>
        </header>

        <div
          ref={scroller}
          className="flex-1 overflow-y-auto rounded-3xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-6"
        >
          {empty ? (
            <div className="flex h-full flex-col items-center justify-center gap-5 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-surface-2">
                <Sparkles
                  size={20}
                  className="text-primary"
                  strokeWidth={1.5}
                />
              </div>
              <div className="space-y-1">
                <p className="font-serif text-2xl text-ink">
                  {isPaused ? 'Sesja wstrzymana' : 'Gotów do pracy?'}
                </p>
                <p className="text-sm text-ink-muted">
                  {isPaused
                    ? 'Kliknij WZNÓW, aby wrócić do sesji.'
                    : 'Wybierz skrót, dołącz zdjęcie albo napisz własne pytanie.'}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => sendSuggestion(s)}
                    disabled={blocked}
                    className="rounded-full border border-line bg-surface-2/60 px-4 py-1.5 text-xs text-ink-muted transition hover:border-primary/50 hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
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
                      {m.images && m.images.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {m.images.map((img, j) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={j}
                              src={`data:${img.mimeType};base64,${img.dataBase64}`}
                              alt={`Załącznik ${j + 1}`}
                              loading="lazy"
                              decoding="async"
                              className="h-24 w-24 rounded-lg border border-line/60 object-cover"
                            />
                          ))}
                        </div>
                      )}
                      {m.content && (
                        <div className="whitespace-pre-wrap">
                          {m.content}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="md max-w-[92%] rounded-2xl bg-surface px-4 py-3 text-sm text-ink ring-1 ring-line/60 sm:px-5 sm:py-4">
                      <MarkdownContent content={m.content} />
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
          className="space-y-2 rounded-3xl border border-line bg-surface/70 p-2 backdrop-blur-sm transition-colors focus-within:border-primary/60"
        >
          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 px-1 pt-1">
              {attachments.map((a, i) => (
                <div key={i} className="group relative">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={a.previewUrl}
                    alt={`Załącznik ${i + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="h-16 w-16 rounded-lg border border-line object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => removeAttachment(i)}
                    aria-label="Usuń załącznik"
                    className="absolute -right-1 -top-1 rounded-full bg-canvas/90 p-1 text-ink-muted opacity-90 transition hover:text-primary"
                  >
                    <X size={10} strokeWidth={2.5} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {notice && <p className="px-2 text-xs text-accent">{notice}</p>}

          <div className="flex items-end gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(e) => onFiles(e.target.files)}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={blocked}
              aria-label="Dołącz zdjęcie z urządzenia"
              title="Dołącz zdjęcie z urządzenia"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/50 text-ink-muted transition hover:border-primary/40 hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ImagePlus size={16} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              onClick={() => setGalleryOpen(true)}
              disabled={blocked || attachments.length >= MAX_IMAGES}
              aria-label="Wybierz z galerii"
              title="Wybierz z galerii"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/50 text-ink-muted transition hover:border-primary/40 hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Images size={16} strokeWidth={1.75} />
            </button>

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
              disabled={blocked}
              placeholder={
                isPaused
                  ? 'Sesja wstrzymana — kliknij WZNÓW'
                  : attachments.length > 0
                  ? 'Dodaj opis załącznika (opcjonalnie)…'
                  : 'Napisz wiadomość…'
              }
              className="min-h-[44px] flex-1 resize-none bg-transparent px-3 py-2.5 text-sm text-ink placeholder:text-ink-muted outline-none disabled:opacity-50"
            />

            <button
              type="submit"
              disabled={
                blocked ||
                loading ||
                (!input.trim() && attachments.length === 0)
              }
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primary px-4 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
            >
              <Send size={14} strokeWidth={2} />
              <span className="hidden sm:inline">Wyślij</span>
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

export default function ChatPage() {
  return (
    <Suspense
      fallback={
        <div className="text-sm text-ink-muted">Ładowanie mentora…</div>
      }
    >
      <ChatInner />
    </Suspense>
  );
}
