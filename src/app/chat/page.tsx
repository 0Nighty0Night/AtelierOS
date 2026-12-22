'use client';

import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Crop,
  ImagePlus,
  Moon,
  Play,
  Power,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import { ChatImage, ChatMessage } from '@/lib/types';
import { MarkdownContent } from '@/components/markdown-content';
import { parseReviewBody, splitSkillBlocks } from '@/lib/markdown';
import { createClient } from '@/lib/supabase/client';
import {
  applySkillUpdateToDb,
  bumpStreakInDb,
  loadProfile,
  loadSkillsFromDb,
  needsDrawingOnboarding,
} from '@/lib/profile-client';
import {
  fileToResizedDataUrl,
  saveGalleryImage,
  updateGalleryReview,
} from '@/lib/community-client';
import { useStatus } from '@/components/status-provider';
import { ActivationAnimation } from '@/components/activation-animation';
import { DeactivationAnimation } from '@/components/deactivation-animation';
import { DrawingProfileOnboarding } from '@/components/drawing-profile-onboarding';
import { ImageEditor } from '@/components/image-editor';
import {
  DrawingProfile,
  EMPTY_DRAWING_PROFILE,
} from '@/lib/drawing-profile';
import { useI18n } from '@/lib/i18n/context';
import type { TranslationKey } from '@/lib/i18n/dictionaries/en';
import { isWorkType, WorkType } from '@/lib/work-type';
import { startOfTodayIso } from '@/lib/chat-retention';
import { useToday } from '@/lib/use-today';

// The chip label doubles as the prompt, so it is sent in the UI language.
const SUGGESTIONS: ReadonlyArray<{ key: TranslationKey }> = [
  { key: 'chat.suggestionTask' },
  { key: 'chat.suggestionWip' },
  { key: 'chat.suggestionIdea' },
];

const WORK_TYPE_OPTIONS: ReadonlyArray<{
  id: WorkType;
  key: TranslationKey;
}> = [
  { id: 'finished', key: 'chat.workType.finished' },
  { id: 'wip', key: 'chat.workType.wip' },
  { id: 'exercise', key: 'chat.workType.exercise' },
];

const MAX_IMAGES = 3;
const MAX_IMAGE_SIZE = 20 * 1024 * 1024;

interface Attachment {
  file: File;
  previewUrl: string;
  mimeType: string;
}

interface ChatRow {
  role: string;
  content: string | null;
  images: unknown;
  work_type?: unknown;
}

function workTypeLabelKey(wt: WorkType): TranslationKey {
  switch (wt) {
    case 'wip':
      return 'chat.workType.wip';
    case 'exercise':
      return 'chat.workType.exercise';
    case 'finished':
    default:
      return 'chat.workType.finished';
  }
}

function dataUrlToBase64(
  dataUrl: string
): { mimeType: string; dataBase64: string } | null {
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  return { mimeType: match[1], dataBase64: match[2] };
}

async function loadMessagesFromDb(): Promise<ChatMessage[]> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  // Próba 1: z kolumną work_type (bazy po migracji 0001).
  const primary = await supabase
    .from('chat_messages')
    .select('role, content, images, work_type')
    .eq('user_id', user.id)
    .gte('created_at', startOfTodayIso())
    .order('created_at', { ascending: true });

  let rows: ChatRow[] | null = (primary.data as ChatRow[] | null) ?? null;

  if (primary.error) {
    // Fallback: starsze bazy bez kolumny work_type. Bez tej ścieżki cała
    // historia znikała — komunikat „column work_type does not exist" był
    // połykany i zwracaliśmy pustą tablicę.
    if (/work_type/i.test(primary.error.message)) {
      const fallback = await supabase
        .from('chat_messages')
        .select('role, content, images')
        .eq('user_id', user.id)
        .gte('created_at', startOfTodayIso())
        .order('created_at', { ascending: true });

      if (fallback.error) {
        console.error(
          '[chat] loadMessagesFromDb (fallback):',
          fallback.error.message
        );
        return [];
      }
      rows = (fallback.data as ChatRow[] | null) ?? null;
    } else {
      console.error('[chat] loadMessagesFromDb:', primary.error.message);
      return [];
    }
  }

  return (rows ?? []).map((m) => ({
    role: m.role as 'user' | 'assistant',
    content: m.content ?? '',
    images: (m.images as ChatImage[] | null) ?? undefined,
    workType: isWorkType(m.work_type) ? m.work_type : undefined,
  }));
}

async function insertMessageToDb(msg: ChatMessage): Promise<void> {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const payload = {
    user_id: user.id,
    role: msg.role,
    content: msg.content,
    images: msg.images ?? null,
    // NULL dla wiadomości assistant, wiadomości bez zdjęcia i starych wpisów.
    work_type: msg.workType ?? null,
  };

  const primary = await supabase.from('chat_messages').insert(payload);
  if (!primary.error) return;

  // Fallback: baza bez kolumny work_type — zapisujemy bez niej, żeby
  // wiadomość nie przepadła (i nie znikała po przełączeniu zakładki).
  if (/work_type/i.test(primary.error.message)) {
    const fallback = await supabase.from('chat_messages').insert({
      user_id: user.id,
      role: msg.role,
      content: msg.content,
      images: msg.images ?? null,
    });
    if (fallback.error) {
      console.error(
        '[chat] insertMessageToDb (fallback):',
        fallback.error.message
      );
    }
    return;
  }

  console.error('[chat] insertMessageToDb:', primary.error.message);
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
  const { t } = useI18n();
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
            {t('chat.activationEyebrow')}
          </p>
          <h1 className="font-serif text-4xl font-medium tracking-tight text-ink sm:text-5xl">
            {t('chat.activationTitle')}
          </h1>
          <p className="text-sm leading-relaxed text-ink-muted">
            {t('chat.activationDesc')}
          </p>
        </div>
        <button
          onClick={onActivate}
          disabled={playingAnimation}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:opacity-40"
        >
          <Play size={14} strokeWidth={2} />
          {playingAnimation ? t('chat.activating') : t('chat.activateDay')}
        </button>
      </div>
    </>
  );
}

function MentorControls({ onOff }: { onOff: () => void }) {
  const { status, setStatus } = useStatus();
  const { t } = useI18n();
  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === 'standby' ? (
        <button
          onClick={() => setStatus('online')}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
        >
          <Play size={12} strokeWidth={2} />
          {t('chat.resume')}
        </button>
      ) : (
        <button
          onClick={() => setStatus('standby')}
          className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink transition hover:bg-surface-2"
        >
          <Moon size={12} strokeWidth={2} />
          {t('chat.standby')}
        </button>
      )}
      <button
        onClick={onOff}
        className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-xs text-ink-muted transition hover:bg-surface-2 hover:text-ink"
      >
        <Power size={12} strokeWidth={2} />
        {t('chat.off')}
      </button>
    </div>
  );
}

function ChatInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useI18n();
  const initialPrompt = searchParams.get('prompt');
  const { status, activated, hydrated, activateToday, endDay } = useStatus();

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  // Indeks załącznika otwartego w edytorze „Przygotuj zdjęcie” (#41).
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [workType, setWorkType] = useState<WorkType>('finished');
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [playingAnimation, setPlayingAnimation] = useState(false);
  const [playingOffAnimation, setPlayingOffAnimation] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const initialSentRef = useRef(false);
  const closingRef = useRef(false);

  // Onboarding profilu rysunku: sprawdzamy profil po zamontowaniu, bo tylko
  // wtedy `loadProfile` ustawia flagę `drawingSchemaReady` w profile-client,
  // od której zależy `needsDrawingOnboarding`. Dopóki profil się nie wczyta,
  // nie wiemy, czy panel pokazać — stąd `profileChecked`.
  const [profileChecked, setProfileChecked] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [initialDrawing, setInitialDrawing] = useState<DrawingProfile>(
    EMPTY_DRAWING_PROFILE
  );

  useEffect(() => {
    let cancelled = false;
    loadProfile().then((p) => {
      if (cancelled) return;
      setInitialDrawing(p?.drawing ?? EMPTY_DRAWING_PROFILE);
      setNeedsOnboarding(needsDrawingOnboarding(p));
      setProfileChecked(true);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleOnboardingComplete = useCallback((_saved: DrawingProfile) => {
    setNeedsOnboarding(false);
  }, []);

  const day = useToday();

  useEffect(() => {
    let cancelled = false;
    setMessages([]);
    loadMessagesFromDb().then((msgs) => {
      if (!cancelled) setMessages(msgs);
    });
    return () => {
      cancelled = true;
    };
  }, [day]);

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
      prev.forEach((a) => URL.revokeObjectURL(a.previewUrl));
      return [];
    });
    setWorkType('finished');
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
        setNotice(t('chat.skipNotImage'));
        continue;
      }
      if (file.size > MAX_IMAGE_SIZE) {
        setNotice(t('chat.skipTooLarge'));
        continue;
      }
      next.push({
        file,
        previewUrl: URL.createObjectURL(file),
        mimeType: file.type,
      });
    }
    setAttachments((prev) => {
      const combined = [...prev, ...next].slice(0, MAX_IMAGES);
      const removed = [...prev, ...next].slice(MAX_IMAGES);
      removed.forEach((a) => URL.revokeObjectURL(a.previewUrl));
      return combined;
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  }

  function replaceAttachment(index: number, blob: Blob) {
    setAttachments((prev) => {
      const copy = [...prev];
      const old = copy[index];
      if (!old) return prev;
      URL.revokeObjectURL(old.previewUrl);
      const name = old.file.name.replace(/\.[^.]+$/, '') + '.jpg';
      const file = new File([blob], name, { type: 'image/jpeg' });
      copy[index] = { file, previewUrl: URL.createObjectURL(file), mimeType: file.type };
      return copy;
    });
    setEditingIndex(null);
  }

  function removeAttachment(index: number) {
    setAttachments((prev) => {
      const copy = [...prev];
      const [removed] = copy.splice(index, 1);
      if (removed) URL.revokeObjectURL(removed.previewUrl);
      return copy;
    });
  }

  async function send(override?: string) {
    if (status !== 'online' || closingRef.current) return;
    const text = (override ?? input).trim();
    if ((!text && attachments.length === 0) || loading) return;

    setLoading(true);
    const pending = attachments;
    const pendingWorkType: WorkType = workType;

    try {
      const images: ChatImage[] = [];
      const slots: ReviewSlot[] = [];

      for (let i = 0; i < pending.length; i++) {
        const a = pending[i];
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
      }

      if (closingRef.current) return;

      if (pending.length > 0) bumpStreakInDb();

      const userMsg: ChatMessage = {
        role: 'user',
        content: text,
        images: images.length > 0 ? images : undefined,
        // Typ pracy ma sens tylko przy wiadomości ze zdjęciem.
        workType: images.length > 0 ? pendingWorkType : undefined,
      };

      const next: ChatMessage[] = [...messages, userMsg];

      setMessages(next);
      setInput('');
      setAttachments([]);
      setWorkType('finished');
      pending.forEach((a) => URL.revokeObjectURL(a.previewUrl));

      await insertMessageToDb(userMsg);

      const skills = await loadSkillsFromDb();

      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: next,
          skills,
          workType: pendingWorkType,
        }),
      });

      if (closingRef.current) return;

      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? t('chat.apiError'));

      if (closingRef.current) return;

      const assistantText = data.text ?? '';
      const assistantMsg: ChatMessage = {
        role: 'assistant',
        content: assistantText,
      };

      await applyAssistantBlocks(assistantText, slots);
      await insertMessageToDb(assistantMsg);

      if (closingRef.current) return;

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (e: unknown) {
      if (closingRef.current) return;
      const msg = e instanceof Error ? e.message : t('chat.unknownError');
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

  useEffect(() => {
    if (initialSentRef.current) return;
    if (!initialPrompt) return;
    // Nie odpalaj `?prompt=` póki nie wiemy, czy użytkownik nie jest właśnie
    // w onboardingu — inaczej wysłalibyśmy wiadomość w tle.
    if (!activated || !profileChecked || needsOnboarding) return;
    initialSentRef.current = true;
    router.replace('/chat');
    send(initialPrompt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt, activated, profileChecked, needsOnboarding]);

  if (!hydrated || !profileChecked) {
    return <div className="text-sm text-ink-muted">{t('common.loading')}</div>;
  }

  if (needsOnboarding) {
    return (
      <DrawingProfileOnboarding
        initial={initialDrawing}
        onComplete={handleOnboardingComplete}
      />
    );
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
  const showWorkTypePicker = attachments.length > 0;

  return (
    <>
      {playingOffAnimation && (
        <DeactivationAnimation onComplete={handleOffAnimationComplete} />
      )}

      <div className="flex h-[calc(100dvh-9rem)] flex-col gap-2 sm:h-[calc(100dvh-13rem)] sm:gap-5">
        <header className="space-y-2 sm:space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-2 sm:gap-3">
            <div className="space-y-1 sm:space-y-2">
              <p className="hidden font-mono text-[11px] uppercase tracking-[0.3em] text-ink-muted sm:block">
                {t('chat.module')}
              </p>
              <h1 className="font-serif text-2xl font-medium tracking-tight text-ink sm:text-5xl">
                {t('chat.title')}
              </h1>
            </div>
            <MentorControls onOff={handleOff} />
          </div>

          {status === 'standby' && (
            <div className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-2 text-xs text-ink">
              ⏸ {t('chat.pausedBanner')}
            </div>
          )}

          <p className="hidden max-w-xl text-sm leading-relaxed text-ink-muted sm:block">
            {t('chat.subtitle')}
          </p>
          {/* AI Act, art. 50: people must know that they talk to an AI system. */}
          <p className="max-w-xl text-xs leading-relaxed text-ink-muted">{t('chat.aiNotice')} {t('chat.clearsAtMidnight')}</p>
        </header>

        <div
          ref={scroller}
          className="flex-1 overflow-y-auto rounded-3xl border border-line bg-surface/70 p-3 backdrop-blur-sm sm:p-6"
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
                  {isPaused ? t('chat.pausedTitle') : t('chat.readyTitle')}
                </p>
                <p className="text-sm text-ink-muted">
                  {isPaused ? t('chat.pausedHint') : t('chat.readyHint')}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s.key}
                    onClick={() => send(t(s.key))}
                    disabled={blocked}
                    className="rounded-full border border-line bg-surface-2/60 px-4 py-1.5 text-xs text-ink-muted transition hover:border-primary/50 hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {t(s.key)}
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
                      {m.workType && m.workType !== 'finished' && (
                        <div className="mb-1.5 font-mono text-[9px] uppercase tracking-[0.2em] text-ink-muted">
                          {t(workTypeLabelKey(m.workType))}
                        </div>
                      )}
                      {m.images && m.images.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {m.images.map((img, j) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={j}
                              src={`data:${img.mimeType};base64,${img.dataBase64}`}
                              alt={t('chat.attachment', { n: j + 1 })}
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
                  <span className="ml-2">{t('chat.thinking')}</span>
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
                    alt={t('chat.attachment', { n: i + 1 })}
                    loading="lazy"
                    decoding="async"
                    className="h-16 w-16 rounded-lg border border-line object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setEditingIndex(i)}
                    aria-label={t('crop.edit')}
                    title={t('crop.edit')}
                    className="absolute -bottom-1 -left-1 rounded-full bg-canvas/90 p-1 text-ink-muted opacity-90 transition hover:text-primary"
                  >
                    <Crop size={10} strokeWidth={2.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeAttachment(i)}
                    aria-label={t('chat.removeAttachment')}
                    className="absolute -right-1 -top-1 rounded-full bg-canvas/90 p-1 text-ink-muted opacity-90 transition hover:text-primary"
                  >
                    <X size={10} strokeWidth={2.5} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {editingIndex !== null && attachments[editingIndex] && (
            <ImageEditor
              src={attachments[editingIndex].previewUrl}
              onApply={(blob) => replaceAttachment(editingIndex, blob)}
              onCancel={() => setEditingIndex(null)}
            />
          )}

          {showWorkTypePicker && (
            <div className="flex flex-wrap items-center gap-2 px-1">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-ink-muted">
                {t('chat.workType.label')}
              </span>
              <div
                role="group"
                aria-label={t('chat.workType.label')}
                className="inline-flex overflow-hidden rounded-full border border-line bg-surface-2/40 text-[11px]"
              >
                {WORK_TYPE_OPTIONS.map((opt) => {
                  const active = workType === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setWorkType(opt.id)}
                      disabled={blocked}
                      aria-pressed={active}
                      className={[
                        'px-3 py-1.5 transition disabled:cursor-not-allowed disabled:opacity-40',
                        active
                          ? 'bg-primary text-white'
                          : 'text-ink-muted hover:bg-surface-2 hover:text-ink',
                      ].join(' ')}
                    >
                      {t(opt.key)}
                    </button>
                  );
                })}
              </div>
              {workType !== 'finished' && (
                <span className="text-[10px] text-ink-muted/80">
                  {t('chat.workType.hint')}
                </span>
              )}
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
              aria-label={t('chat.attach')}
              title={t('chat.attach')}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-line bg-surface-2/50 text-ink-muted transition hover:border-primary/40 hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ImagePlus size={16} strokeWidth={1.75} />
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
                  ? t('chat.pausedPlaceholder')
                  : attachments.length > 0
                  ? t('chat.attachPlaceholder')
                  : t('chat.placeholder')
              }
              className="min-h-[40px] flex-1 resize-none bg-transparent px-3 py-2 text-sm text-ink placeholder:text-ink-muted outline-none disabled:opacity-50 sm:min-h-[44px] sm:py-2.5"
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
              <span className="hidden sm:inline">{t('chat.send')}</span>
            </button>
          </div>
        </form>
      </div>
    </>
  );
}

export default function ChatPage() {
  const { t } = useI18n();
  return (
    <Suspense
      fallback={
        <div className="text-sm text-ink-muted">{t('chat.loadingMentor')}</div>
      }
    >
      <ChatInner />
    </Suspense>
  );
}
