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
