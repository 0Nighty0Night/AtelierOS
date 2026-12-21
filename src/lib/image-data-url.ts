/**
 * Content check for `data:image/...;base64,` payloads stored in the DB and
 * later served to other users (posts, gallery, messages, contest entries).
 *
 * The MIME prefix alone is caller-controlled text: anyone could label an
 * HTML file, a script or arbitrary binary as `image/png`. Here we also
 * require a well-formed base64 body whose first bytes are a real PNG, JPEG,
 * WebP or GIF signature. Any of the four is accepted regardless of the
 * declared type, because browsers' FileReader labels files by extension and
 * mislabeled-but-real images must keep working.
 */
const DATA_URL_PREFIX = /^data:image\/(png|jpe?g|webp|gif);base64,/i;
const BASE64_BODY = /^[A-Za-z0-9+/]+={0,2}$/;

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((byte, i) => bytes[offset + i] === byte);
}

const ascii = (text: string) => Array.from(text, (ch) => ch.charCodeAt(0));

export function hasImageSignature(bytes: Uint8Array): boolean {
  return (
    startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) || // PNG
    startsWith(bytes, [0xff, 0xd8, 0xff]) || // JPEG
    startsWith(bytes, ascii('GIF87a')) ||
    startsWith(bytes, ascii('GIF89a')) ||
    (startsWith(bytes, ascii('RIFF')) && startsWith(bytes, ascii('WEBP'), 8)) // WebP
  );
}

export function isSafeImageDataUrl(value: string): boolean {
  const prefix = DATA_URL_PREFIX.exec(value);
  if (!prefix) return false;
  const body = value.slice(prefix[0].length);
  if (body.length < 4 || body.length % 4 !== 0 || !BASE64_BODY.test(body)) return false;
  // 16 base64 chars = 12 bytes, enough for every signature above.
  // `atob` (not Buffer) because these schemas are also bundled client-side.
  const head = Uint8Array.from(atob(body.slice(0, 16)), (ch) => ch.charCodeAt(0));
  return hasImageSignature(head);
}
