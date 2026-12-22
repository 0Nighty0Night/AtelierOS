/** Enough for every text form in the app. */
export const JSON_BODY_LIMIT = 64 * 1024;
/** One image as a base64 data URL plus text fields. */
export const IMAGE_BODY_LIMIT = 8 * 1024 * 1024;
/** A mentor conversation: several images across the history. */
export const CHAT_BODY_LIMIT = 25 * 1024 * 1024;

/**
 * Reads a JSON body without ever holding more than `maxBytes` in memory.
 * Returns `null` for an oversized, unreadable or malformed body, so every
 * handler answers 400 through its normal validation path.
 *
 * `Content-Length` alone is not enough: a chunked request does not send it.
 */
export async function readJson(req: Request, maxBytes: number = JSON_BODY_LIMIT): Promise<unknown> {
  if (Number(req.headers.get('content-length') ?? 0) > maxBytes) return null;
  if (!req.body) return null;

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    return null;
  }
}
