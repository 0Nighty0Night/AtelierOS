/**
 * Single source of truth for API input limits.
 *
 * Keeping these here means zod schemas, UI hints and any defensive server
 * checks cannot silently drift apart. Values are intentionally in one place.
 */

/** Max decoded (binary) size of a single chat image attachment. */
export const CHAT_IMAGE_MAX_BYTES = 5 * 1024 * 1024;

/**
 * Max base64 length of a single chat image attachment. Base64 inflates the
 * binary payload by 4/3 plus padding, so derive it from the byte cap.
 */
export const CHAT_IMAGE_MAX_BASE64_CHARS = Math.ceil(
  (CHAT_IMAGE_MAX_BYTES * 4) / 3
);

/** Max number of images that may be attached to one chat message. */
export const CHAT_MESSAGE_MAX_IMAGES = 3;

/** Max character length of a chat message body. */
export const CHAT_MESSAGE_MAX_CHARS = 8000;

/** Max number of messages that may be sent in one chat completion request. */
export const CHAT_REQUEST_MAX_MESSAGES = 40;

/** Image MIME types accepted by the chat upload path. */
export const CHAT_ALLOWED_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type ChatAllowedMimeType = (typeof CHAT_ALLOWED_MIME_TYPES)[number];

/** Max character length of a provider model name, e.g. "gemini-2.0-flash". */
export const MODEL_NAME_MAX_CHARS = 100;

/**
 * Dozwolone prefiksy `data:` URL dla zdjęć w prywatnych wiadomościach.
 *
 * Zdjęcie trzymamy jako samowystarczalny data URL, więc pojedyncze
 * `GET /api/messages` wystarcza do wyrenderowania wątku — bez drugiego
 * round-tripu do Storage i bez martwienia się o wygasające signed URL-e.
 *
 * `fileToResizedDataUrl()` w kliencie zawsze produkuje JPEG, ale schemat
 * dopuszcza też PNG/WEBP — gdyby ktoś kiedyś wstawiał je bezpośrednio.
 */
export const MESSAGE_IMAGE_PREFIXES = [
  'data:image/jpeg;base64,',
  'data:image/png;base64,',
  'data:image/webp;base64,',
] as const;

/**
 * Maksymalna długość data URL zdjęcia w wiadomości. Ten sam budżet bajtów
 * co załącznik czatu, plus zapas na prefiks `data:…;base64,`.
 */
export const MESSAGE_IMAGE_MAX_CHARS = CHAT_IMAGE_MAX_BASE64_CHARS + 64;

/* Gallery ---------------------------------------------------------------- */

/**
 * Maksymalna długość `name` w `gallery_items`. Nazwa pliku / podpis zdjęcia
 * — 200 znaków to górna granica bezpieczeństwa, nie zachęta.
 */
export const GALLERY_NAME_MAX_CHARS = 200;

/**
 * Maksymalna długość `data_url` w `gallery_items`. Galeria trzyma obrazy
 * z tej samej ścieżki co czat (`fileToResizedDataUrl` → JPEG 1600 px / 85),
 * więc budżet jest identyczny z załącznikiem czatu. Definiujemy jawnie,
 * żeby `createGalleryImageBodySchema` i endpoint nie były splecione
 * z limitami czatu — zmiana budżetu czatu nie powinna po cichu zmienić
 * budżetu galerii.
 */
export const GALLERY_IMAGE_MAX_CHARS = MESSAGE_IMAGE_MAX_CHARS;
