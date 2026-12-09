import { MAX_IMAGE_BYTES } from "@/app/anthropic/anthropicConst";
import { AppError } from "@/lib/errors/AppError";
import { detectImageMimeType } from "@/app/storedImage/storedImageLogic";
import type { StoredImageMimeType } from "@/app/storedImage/StoredImageTypes";
import { COMMONS_THUMBNAIL_WIDTHS_PX } from "@/app/learn/admin/claude/claudeCardsConst";
import { describeCommonsStatus, fetchCommons } from "@/app/learn/admin/claude/_lib/commonsHttp";
import { lookupCommonsFile } from "@/app/learn/admin/claude/_lib/searchCommons";
import type { CommonsImageHit } from "@/app/learn/admin/claude/_tools/commonsLogic";

export type CommonsImage = { hit: CommonsImageHit; bytes: Buffer; mimeType: StoredImageMimeType };

// Server memory only. A conversation re-expands its pictures on every model call, and without this each
// call would ask Commons again for every photo in the history. A restart empties it, which costs nothing.
const CACHE_LIMIT = 40;
const cache = new Map<string, CommonsImage>();

function cacheKey({ fileTitle, widthPx }: { fileTitle: string; widthPx: number }): string {
  return `${widthPx}|${fileTitle}`;
}

function remember({ key, image }: { key: string; image: CommonsImage }): void {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(key, image);
}

function unavailable(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

/**
 * Downloads one thumbnail from `upload.wikimedia.org`. The URL comes from Commons metadata, never from the
 * caller, and `lookupCommonsFile` has already limited it to that host. Redirects are refused, the size is
 * capped while reading, and the bytes must really be a picture the store accepts. Returns null when the
 * thumbnail is over the size limit, so the caller can ask for a narrower one.
 */
async function downloadThumbnail(hit: CommonsImageHit): Promise<{ bytes: Buffer; mimeType: StoredImageMimeType } | null> {
  const response = await fetchCommons({ url: hit.thumbnailUrl, followRedirects: false });
  if (!response.ok) throw unavailable(`The photo "${hit.title}" could not be downloaded. ${describeCommonsStatus(response.status)}`);

  const declaredLength = Number(response.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_IMAGE_BYTES) return null;

  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length > MAX_IMAGE_BYTES) return null;
  const mimeType = detectImageMimeType(bytes);
  if (mimeType === null) throw unavailable(`The photo "${hit.title}" is not a JPEG, PNG or WebP picture.`);
  return { bytes, mimeType };
}

/**
 * One Commons photo as bytes, at `widthPx` or narrower if that is over the size limit. The license is checked
 * here, on every call, so a title is held to the same rules wherever it is used.
 */
export async function fetchCommonsImage({
  fileTitle,
  widthPx,
}: {
  fileTitle: string;
  widthPx: number;
}): Promise<CommonsImage> {
  // Under the width that was asked for as well as the one that worked, so a photo that needed a narrower
  // thumbnail is not looked up at the wide one again on every call.
  const requestedKey = cacheKey({ fileTitle, widthPx });
  const cachedForRequest = cache.get(requestedKey);
  if (cachedForRequest !== undefined) return cachedForRequest;

  const widths = COMMONS_THUMBNAIL_WIDTHS_PX.filter((candidate) => candidate <= widthPx);
  for (const candidate of widths.length > 0 ? widths : COMMONS_THUMBNAIL_WIDTHS_PX.slice(-1)) {
    const key = cacheKey({ fileTitle, widthPx: candidate });
    const cached = cache.get(key);
    if (cached !== undefined) return cached;

    const hit = await lookupCommonsFile({ fileTitle, widthPx: candidate });
    if (hit === null) {
      throw unavailable(`"${fileTitle}" is not on Wikimedia Commons, is not freely licensed, or is not a usable photo.`);
    }
    const downloaded = await downloadThumbnail(hit);
    if (downloaded === null) continue;

    const image = { hit, ...downloaded };
    remember({ key, image });
    if (key !== requestedKey) remember({ key: requestedKey, image });
    return image;
  }
  throw unavailable(`The photo "${fileTitle}" is too large to use, even as a small thumbnail.`);
}
