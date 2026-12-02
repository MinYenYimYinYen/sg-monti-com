// The browser's copy of stored PDF pages. Redux holds only what is loaded (this file's types); the
// bytes are in pageCacheBytes.ts, outside the store, because Redux cannot hold them.

export type PageLoadStatus = "loading" | "loaded" | "failed";

export type PageLoad = {
  status: PageLoadStatus;
  /** Why the page could not be fetched, when `status` is `failed`, otherwise null. */
  failureMessage: string | null;
};

/**
 * Which pages of which PDFs the browser has, or is fetching. Keyed by `pdfKey`, then by page number
 * (a number key is a string at runtime, which is harmless). A page that is absent was never asked
 * for, or has been dropped from the cache.
 *
 * Invariant: `status === "loaded"` means `pageCacheBytes` holds that page's bytes. Only
 * `loadStoredPdfPagesThunk.ts` writes both sides, so they stay in step.
 */
export type PdfPageLoads = Record<string, Record<number, PageLoad>>;

/** One page, named by what identifies it. The pointer a screen, or a request to the AI, uses. */
export type PdfPageRef = {
  pdfKey: string;
  pageNumber: number;
};
