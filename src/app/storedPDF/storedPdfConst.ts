/**
 * Raw bytes one upload request may carry, whether that is several small pages or one part of a big one.
 * Base64 adds a third, which keeps the body under the platform's 4.5 MB request limit, so this is the
 * figure to lower if the platform's limit is lower.
 */
export const PDF_PART_BYTES = 3_000_000;

/**
 * Largest single page the server will store, in raw bytes. A page over `PDF_PART_BYTES` is uploaded in
 * parts and read back whole. It matches `MAX_DOCUMENT_BYTES` (`anthropicConst.ts`): a bigger page could be
 * stored and viewed, but Claude could never open it.
 */
export const PDF_MAX_PAGE_BYTES = 10_000_000;

/** Most parts one page may be uploaded in. */
export const PDF_MAX_PAGE_PARTS = Math.ceil(PDF_MAX_PAGE_BYTES / PDF_PART_BYTES);

/** Most pages one PDF may have. The biggest one we expect is 454. */
export const PDF_MAX_PAGES = 1000;

/** Raw bytes of pages one `putPages` request may carry: the same limit as a part. */
export const PDF_REQUEST_BYTE_BUDGET = PDF_PART_BYTES;

/** Most pages in one upload request, for files whose pages are tiny. */
export const PDF_MAX_PAGES_PER_REQUEST = 100;

/** Tries for one upload request before the upload stops. Each page is insert-only, so a repeat is safe. */
export const PDF_UPLOAD_ATTEMPTS = 3;

/** How many pages are measured between two progress updates, so the screen is not redrawn 454 times. */
export const PDF_SIZE_CHECK_PROGRESS_EVERY = 5;

/** How long a loaded list of PDF metadata counts as fresh. */
export const STORED_PDF_LIST_STALE_MS = 15 * 60 * 1000;

/**
 * What the browser keeps of fetched PDF pages, in bytes (about 240 pages of the average 270 KB). Past
 * it the least recently used pages are dropped and fetched again when they are next shown.
 */
export const PDF_PAGE_CACHE_MAX_BYTES = 64 * 1024 * 1024;

/** Pages fetched at the same time when a range is loaded. */
export const PDF_PAGE_FETCH_CONCURRENCY = 10;

/** How many pages after the one on screen are fetched ahead, so Next is instant. */
export const PDF_PAGE_PREFETCH_COUNT = 2;

/** Width in pixels a page is drawn at. The page keeps its proportions. */
export const PDF_PAGE_DISPLAY_WIDTH_PX = 900;
