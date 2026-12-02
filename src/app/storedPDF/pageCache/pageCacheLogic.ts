import type { PageLoad, PdfPageLoads } from "@/app/storedPDF/pageCache/pageCacheTypes";

// Pure helpers with no browser, store or React imports.

/** The page numbers from `firstPage` to `lastPage`, both included. */
export function listPageNumbers({ firstPage, lastPage }: { firstPage: number; lastPage: number }): number[] {
  return Array.from({ length: Math.max(0, lastPage - firstPage + 1) }, (_, offset) => firstPage + offset);
}

/**
 * The pages of the range that still need fetching. A page that is loading or loaded is skipped, so a
 * range can be asked for again, and ranges can overlap, without fetching a page twice. A failed page
 * is fetched again.
 */
export function findPagesToLoad({
  pageLoads,
  pdfKey,
  firstPage,
  lastPage,
}: {
  pageLoads: PdfPageLoads;
  pdfKey: string;
  firstPage: number;
  lastPage: number;
}): number[] {
  const loadsOfPdf = pageLoads[pdfKey] ?? {};
  return listPageNumbers({ firstPage, lastPage }).filter((pageNumber) => {
    const status = loadsOfPdf[pageNumber]?.status;
    return status !== "loading" && status !== "loaded";
  });
}

/**
 * Which pages to drop so that `currentBytes` plus `incomingBytes` fits in `maxBytes`. `leastRecentFirst`
 * is the cached pages with the one used longest ago first, and `protectedKeys` are never chosen, so a
 * page on screen is not dropped. Stops when it fits, or when nothing droppable is left.
 */
export function pickPagesToEvict({
  leastRecentFirst,
  protectedKeys,
  currentBytes,
  incomingBytes,
  maxBytes,
}: {
  leastRecentFirst: { cacheKey: string; byteLength: number }[];
  protectedKeys: ReadonlySet<string>;
  currentBytes: number;
  incomingBytes: number;
  maxBytes: number;
}): string[] {
  const evicted: string[] = [];
  let bytes = currentBytes;
  for (const { cacheKey, byteLength } of leastRecentFirst) {
    if (bytes + incomingBytes <= maxBytes) break;
    if (protectedKeys.has(cacheKey)) continue;
    evicted.push(cacheKey);
    bytes -= byteLength;
  }
  return evicted;
}

/** The status of one page, or undefined when it was never asked for. */
export function findPageLoad({
  pageLoads,
  pdfKey,
  pageNumber,
}: {
  pageLoads: PdfPageLoads;
  pdfKey: string;
  pageNumber: number;
}): PageLoad | undefined {
  return pageLoads[pdfKey]?.[pageNumber];
}

/** Splits a list into groups of at most `size`, in order. */
export function chunkList<Item>({ list, size }: { list: Item[]; size: number }): Item[][] {
  const groups: Item[][] = [];
  for (let start = 0; start < list.length; start += size) groups.push(list.slice(start, start + size));
  return groups;
}
