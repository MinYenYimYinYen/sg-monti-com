import { PDF_PAGE_CACHE_MAX_BYTES } from "@/app/storedPDF/storedPdfConst";
import { pickPagesToEvict } from "@/app/storedPDF/pageCache/pageCacheLogic";
import type { PdfPageRef } from "@/app/storedPDF/pageCache/pageCacheTypes";

// The bytes of fetched pages, outside Redux on purpose: a Blob is not serializable, and PDF bytes
// are never put in the store (see 01_dataRequirements.md). Redux holds only which pages are loaded.
// Client only. It is written only by the load thunk. A screen may `peekCachedPageBlob` while it
// renders, which changes nothing, and calls `markPageUsed` from an effect.
//
// Pages are kept as Blobs. react-pdf reads a Blob into a fresh buffer each time it opens one, which
// matters because PDF.js empties the buffer it is given: raw bytes could be shown once and then be gone.
//
// A Map keeps insertion order, so re-inserting a page on use makes the first key the one used longest ago.

const blobsByCacheKey = new Map<string, { blob: Blob; ref: PdfPageRef }>();
let cachedBytes = 0;

function cacheKeyOf({ pdfKey, pageNumber }: PdfPageRef): string {
  return `${pdfKey}:${pageNumber}`;
}

/** The page's Blob, or null when it is not cached. Changes nothing, so it is safe to call while rendering. */
export function peekCachedPageBlob(ref: PdfPageRef): Blob | null {
  return blobsByCacheKey.get(cacheKeyOf(ref))?.blob ?? null;
}

/** Counts a page as just used, so it is the last to be dropped. Call it from an effect, not while rendering. */
export function markPageUsed(ref: PdfPageRef): void {
  const cacheKey = cacheKeyOf(ref);
  const cached = blobsByCacheKey.get(cacheKey);
  if (!cached) return;
  blobsByCacheKey.delete(cacheKey);
  blobsByCacheKey.set(cacheKey, cached);
}

/**
 * Keeps a page, first dropping the least recently used ones to stay within the budget, and returns
 * the pages it dropped so the caller can tell Redux. `protectedRefs` (pages on screen) are never
 * dropped, so the cache may briefly exceed its budget when everything left is protected.
 */
export function rememberPageBlob({ ref, blob, protectedRefs }: { ref: PdfPageRef; blob: Blob; protectedRefs: PdfPageRef[] }): PdfPageRef[] {
  const cacheKey = cacheKeyOf(ref);
  const existing = blobsByCacheKey.get(cacheKey);
  if (existing) {
    cachedBytes -= existing.blob.size;
    blobsByCacheKey.delete(cacheKey);
  }

  const evictedKeys = pickPagesToEvict({
    leastRecentFirst: [...blobsByCacheKey.entries()].map(([key, cached]) => ({
      cacheKey: key,
      byteLength: cached.blob.size,
    })),
    protectedKeys: new Set(protectedRefs.map(cacheKeyOf)),
    currentBytes: cachedBytes,
    incomingBytes: blob.size,
    maxBytes: PDF_PAGE_CACHE_MAX_BYTES,
  });

  const evictedRefs: PdfPageRef[] = [];
  for (const evictedKey of evictedKeys) {
    const evicted = blobsByCacheKey.get(evictedKey);
    if (!evicted) continue;
    cachedBytes -= evicted.blob.size;
    blobsByCacheKey.delete(evictedKey);
    evictedRefs.push(evicted.ref);
  }

  blobsByCacheKey.set(cacheKey, { blob, ref });
  cachedBytes += blob.size;
  return evictedRefs;
}

/** Drops every page of a PDF, for when the PDF is deleted. Returns what it dropped. */
export function forgetPdfPageBlobs(pdfKey: string): PdfPageRef[] {
  const forgotten: PdfPageRef[] = [];
  for (const [cacheKey, cached] of [...blobsByCacheKey.entries()]) {
    if (cached.ref.pdfKey !== pdfKey) continue;
    cachedBytes -= cached.blob.size;
    blobsByCacheKey.delete(cacheKey);
    forgotten.push(cached.ref);
  }
  return forgotten;
}
