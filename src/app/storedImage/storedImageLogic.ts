import type { StoredImageMimeType } from "@/app/storedImage/StoredImageTypes";

// Pure helpers with no server imports, so a client component can use `storedImageUrl`.

/** Where the browser fetches a picture's bytes. The GET route is api/[imageKey]/route.ts. */
export function storedImageUrl(imageKey: string): string {
  return `/storedImage/api/${imageKey}`;
}

const JPEG_SIGNATURE = [0xff, 0xd8, 0xff];
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const RIFF_SIGNATURE = [0x52, 0x49, 0x46, 0x46];
const WEBP_SIGNATURE = [0x57, 0x45, 0x42, 0x50];

function hasSignature({
  bytes,
  signature,
  offset,
}: {
  bytes: Uint8Array;
  signature: number[];
  offset: number;
}): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte);
}

/** The type the bytes really are, from their leading bytes, or null for anything we do not store. */
export function detectImageMimeType(bytes: Uint8Array): StoredImageMimeType | null {
  if (hasSignature({ bytes, signature: JPEG_SIGNATURE, offset: 0 })) return "image/jpeg";
  if (hasSignature({ bytes, signature: PNG_SIGNATURE, offset: 0 })) return "image/png";
  // WebP is a RIFF container: "RIFF", four size bytes, then "WEBP".
  if (
    hasSignature({ bytes, signature: RIFF_SIGNATURE, offset: 0 }) &&
    hasSignature({ bytes, signature: WEBP_SIGNATURE, offset: 8 })
  ) {
    return "image/webp";
  }
  return null;
}

/** A byte count for people: "512 B", "48.3 KB", "1.2 MB". */
export function formatByteLength(byteLength: number): string {
  if (byteLength < 1024) return `${byteLength} B`;
  if (byteLength < 1024 * 1024) return `${(byteLength / 1024).toFixed(1)} KB`;
  return `${(byteLength / (1024 * 1024)).toFixed(1)} MB`;
}

/** The longest base64 text that can decode to `byteLimit` bytes: 4 characters per 3 bytes, plus padding. */
export function maxBase64Length(byteLimit: number): number {
  return Math.ceil(byteLimit / 3) * 4 + 4;
}
