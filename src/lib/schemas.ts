import { z } from 'zod';
import { isSafeImageDataUrl } from '@/lib/image-data-url';
import {
  CHAT_ALLOWED_MIME_TYPES,
  CHAT_IMAGE_MAX_BASE64_CHARS,
  CHAT_MESSAGE_MAX_CHARS,
  CHAT_MESSAGE_MAX_IMAGES,
  CHAT_REQUEST_MAX_MESSAGES,
  GALLERY_IMAGE_MAX_CHARS,
  GALLERY_NAME_MAX_CHARS,
  MESSAGE_IMAGE_MAX_CHARS,
  MESSAGE_IMAGE_PREFIXES,
  MODEL_NAME_MAX_CHARS,
} from '@/lib/constants';

/**
 * Validation of identifiers from Postgres. `gen_random_uuid()` produces UUID
 * v4, but `zod.uuid()` also accepts v1-v5 in case the default ever changes.
 *
 * Used in route handlers to reject garbage `id` values before touching the
 * database — critical in paths that build PostgREST `.or(...)` fragments,
 * where an unvalidated string could alter the query shape (PostgREST
 * injection).
 */
export const uuidSchema = z.string().uuid();

/* Chat ------------------------------------------------------------------- */

const chatImageSchema = z.object({
  mimeType: z.enum(CHAT_ALLOWED_MIME_TYPES),
  dataBase64: z.string().min(1).max(CHAT_IMAGE_MAX_BASE64_CHARS),
});

const chatMessageSchema = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().max(CHAT_MESSAGE_MAX_CHARS),
  images: z.array(chatImageSchema).max(CHAT_MESSAGE_MAX_IMAGES).optional(),
});

const chatSkillSchema = z.object({
  key: z.string().min(1).max(50).optional(),
  label: z.string().min(1).max(100),
  value: z.number().finite(),
});

/**
 * Chat completion request body.
 *
 * `provider` and `model` may be echoed back by the UI, but the server never
 * uses them to drive the upstream call — it always reads them from the
 * authenticated user's profile. The schema still constrains them so a
 * hand-crafted request cannot smuggle arbitrary strings anywhere near the
 * provider SDK.
 */
export const chatRequestSchema = z.object({
  messages: z.array(chatMessageSchema).min(1).max(CHAT_REQUEST_MAX_MESSAGES),
  provider: z.enum(['gemini', 'groq']).optional(),
  model: z
    .string()
    .max(MODEL_NAME_MAX_CHARS)
    .regex(/^[A-Za-z0-9._:/-]+$/, 'unsafe characters in model name')
    .optional(),
  skills: z.array(chatSkillSchema).max(50).optional(),
});

export type ChatRequestInput = z.infer<typeof chatRequestSchema>;

/* Helpers ---------------------------------------------------------------- */

/**
 * Coerces a query-string value into a clamped integer. Anything that cannot
 * be interpreted as a finite number falls back to `def`; valid values are
 * clamped to [min, max]. The limiter is about *abuse resistance*, not about
 * rejecting a request because the client asked for `limit=999999`.
 */
function clampedInt(min: number, max: number, def: number) {
  return z
    .union([z.string(), z.number(), z.null(), z.undefined()])
    .transform((v) => {
      if (v === undefined || v === null || v === '') return def;
      const n = typeof v === 'string' ? Number(v) : v;
      if (!Number.isFinite(n)) return def;
      return Math.max(min, Math.min(max, Math.floor(n)));
    });
}

/* Posts feed ------------------------------------------------------------- */

export const POST_FEED_SORTS = ['new', 'hot', 'random'] as const;
export type PostFeedSort = (typeof POST_FEED_SORTS)[number];

export const postsQuerySchema = z.object({
  user_id: uuidSchema.optional(),
  mine: z.enum(['0', '1']).optional(),
  sort: z.enum(POST_FEED_SORTS).catch('new'),
  limit: clampedInt(1, 100, 40),
  offset: clampedInt(0, 10_000, 0),
  before: z
    .string()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'invalid ISO timestamp')
    .optional(),
});

/* Comments --------------------------------------------------------------- */

export const commentBodySchema = z.object({
  content: z.string().trim().min(1).max(500),
});

/* Messages --------------------------------------------------------------- */

/**
 * Zdjęcie w prywatnej wiadomości. Walidujemy pełny prefiks MIME (a nie tylko
 * `data:image/`), żeby klient nie mógł przemycić `data:application/…` do
 * kolumny `image_data` i później renderować tego jako `<img>` u odbiorcy.
 */
export const messageImageSchema = z
  .string()
  .max(MESSAGE_IMAGE_MAX_CHARS)
  .refine(
    (value) =>
      MESSAGE_IMAGE_PREFIXES.some((prefix) => value.startsWith(prefix)) &&
      isSafeImageDataUrl(value),
    'unsupported image payload'
  );

/**
 * Prywatna wiadomość niesie tekst, zdjęcie, albo jedno i drugie. Sam tekst
 * (bez zdjęcia) jest wymagany gdy nie ma obrazka — `refine` na dole pilnuje,
 * żeby nie dało się wysłać pustej wiadomości.
 */
export const createMessageSchema = z
  .object({
    to: uuidSchema,
    content: z.string().trim().max(1000).default(''),
    imageData: messageImageSchema.optional(),
  })
  .refine((value) => value.content.length > 0 || !!value.imageData, {
    message: 'message must contain text or an image',
    path: ['content'],
  });

export const messagesQuerySchema = z.object({
  with: uuidSchema.optional(),
});

/* Friends ---------------------------------------------------------------- */

export const FRIEND_ACTIONS = [
  'request',
  'accept',
  'decline',
  'remove',
] as const;
export type FriendAction = (typeof FRIEND_ACTIONS)[number];

export const friendActionSchema = z.object({
  targetId: uuidSchema,
  action: z.enum(FRIEND_ACTIONS),
});

export const friendsQuerySchema = z.object({
  user_id: uuidSchema.optional(),
});

/* Thoughts --------------------------------------------------------------- */

export const THOUGHT_MAX_LENGTH = 200;

export const thoughtBodySchema = z.object({
  content: z.string().trim().min(1).max(THOUGHT_MAX_LENGTH),
});

export const thoughtsQuerySchema = z.object({
  scope: z.enum(['friends']).optional(),
  user_id: uuidSchema.optional(),
});

/* AI provider keys ------------------------------------------------------- */

export const aiProviderSchema = z.enum(['gemini', 'groq']);

export const aiKeySchema = z.object({
  provider: aiProviderSchema.default('gemini'),
  apiKey: z.string().max(500).default(''),
});

/* Gallery ---------------------------------------------------------------- */

/**
 * Obraz zapisywany do galerii (`POST /api/gallery`). Ta sama filozofia
 * walidacji co `messageImageSchema` — akceptujemy wyłącznie pełny prefiks
 * `data:image/<format>;base64,`, żeby do kolumny `data_url` nie wpadło
 * `data:application/…`, które potem trafiłoby do `<img src>` u innych.
 *
 * Uwaga: galeria to `data_url` (nazwa kolumny), a nie `image_data` jak
 * w `posts` / `messages` — schema celowo powtarza regex inline, zamiast
 * importować go z innego schematu, bo kolumny mają różne budżety długości
 * (`POST_IMAGE_MAX_CHARS` vs `GALLERY_IMAGE_MAX_CHARS`).
 */
const galleryImageDataUrlSchema = z
  .string()
  .max(GALLERY_IMAGE_MAX_CHARS)
  .refine(
    isSafeImageDataUrl,
    'unsupported image payload'
  );

/**
 * Body `POST /api/gallery`.
 *
 * `user_id` celowo NIE jest częścią schematu — endpoint bierze je z sesji.
 * Bez tego spreparowany request mógłby wstawić zdjęcie „za kogoś” (dokładnie
 * tak jak w `POST /api/posts`). `name` ma sensowny górny limit, `dataUrl`
 * przechodzi przez tę samą bramkę co załącznik czatu.
 */
export const createGalleryImageBodySchema = z.object({
  name: z.string().trim().min(1).max(GALLERY_NAME_MAX_CHARS),
  dataUrl: galleryImageDataUrlSchema,
});

export type CreateGalleryImageInput = z.infer<
  typeof createGalleryImageBodySchema
>;

/* Posts (create) ---------------------------------------------------------- */

/** Limit z pola w `/community/new` (`maxLength={500}`). */
export const POST_CAPTION_MAX_CHARS = 500;

/**
 * Body `POST /api/posts` (PR-S3). `user_id` bierze endpoint z sesji.
 * Obraz przechodzi przez tę samą bramkę co załącznik wiadomości
 * (tylko `data:image/...;base64,`, limit długości), żeby do feedu nie trafił
 * wielomegabajtowy wiersz ani `data:` innego typu.
 */
export const createPostBodySchema = z.object({
  caption: z.string().trim().max(POST_CAPTION_MAX_CHARS).optional().default(''),
  imageDataUrl: z
    .string()
    .max(MESSAGE_IMAGE_MAX_CHARS)
    .refine(
      isSafeImageDataUrl,
      'unsupported image payload'
    ),
  mentorHeader: z.string().max(2000).nullable().optional(),
  mentorScores: z
    .array(
      z.object({
        label: z.string().min(1).max(100),
        // Przycinamy zamiast odrzucać: stare recenzje w galerii mogą mieć
        // wartości spoza skali (znany bug „0–100 zamiast 1–10”).
        value: z.number().finite().transform((v) => Math.max(0, Math.min(10, v))),
      })
    )
    .max(20)
    .nullable()
    .optional(),
  skillsBefore: z.array(chatSkillSchema).max(50).optional().default([]),
  skillsAfter: z.array(chatSkillSchema).max(50).optional().default([]),
});

export type CreatePostInput = z.infer<typeof createPostBodySchema>;

/* Community — krytyka rówieśnicza (plan §14, §16.2) ----------------------- */

export const COMMUNITY_CAPTION_MAX_CHARS = 2000;
export const COMMUNITY_CRITIQUE_MAX_CHARS = 500;
export const COMMUNITY_MEDIUM_MAX_CHARS = 40;

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((v) => (v ? v : null));

/** Body `POST /api/community/works`. Obraz = zdjęcie z galerii autora. */
export const createCommunityWorkBodySchema = z.object({
  galleryItemId: uuidSchema,
  caption: z.string().trim().max(COMMUNITY_CAPTION_MAX_CHARS).default(''),
  medium: optionalText(COMMUNITY_MEDIUM_MAX_CHARS),
  open: z.boolean().default(true),
});

const score = z.number().int().min(1).max(10);

/** Body `POST /api/community/works/[id]/rate` — 6 × `SkillKey`, 1–10. */
export const rateCommunityWorkBodySchema = z.object({
  anatomy: score,
  pose: score,
  line: score,
  color: score,
  light: score,
  detail: score,
  strengths: optionalText(COMMUNITY_CRITIQUE_MAX_CHARS),
  toConsider: optionalText(COMMUNITY_CRITIQUE_MAX_CHARS),
});

export const communityWorkStatusBodySchema = z.object({
  status: z.enum(['open', 'closed']),
});

/** Query `GET /api/community/works`. `sort=week` → Wybrane tygodnia (top 5). */
export const communityWorksQuerySchema = z.object({
  before: z.string().datetime({ offset: true }).optional(),
  medium: z.string().trim().max(COMMUNITY_MEDIUM_MAX_CHARS).optional(),
  user_id: uuidSchema.optional(),
  sort: z.enum(['new', 'week']).default('new'),
  limit: z.coerce.number().int().min(1).max(30).default(20),
});
