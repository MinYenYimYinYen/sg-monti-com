import { PDF_MAX_PAGES, PDF_MAX_PAGES_PER_REQUEST, PDF_REQUEST_BYTE_BUDGET } from "@/app/storedPDF/storedPdfConst";
import type {
  PdfPageSize,
  PdfSizeReport,
  StoredPdfDoc,
  StoredPdfUploadStatus,
} from "@/app/storedPDF/StoredPdfTypes";

// Pure helpers with no browser or server imports, shared by the browser and the routes.

/** A byte count for people: "512 B", "48.3 KB", "1.2 MB". */
export function formatPdfByteLength(byteLength: number): string {
  if (byteLength < 1000) return `${byteLength} B`;
  if (byteLength < 1000 * 1000) return `${(byteLength / 1000).toFixed(1)} KB`;
  return `${(byteLength / (1000 * 1000)).toFixed(1)} MB`;
}

/** The longest base64 text that can decode to `byteLimit` bytes: 4 characters per 3 bytes, plus padding. */
export function maxBase64Length(byteLimit: number): number {
  return Math.ceil(byteLimit / 3) * 4 + 4;
}

const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** Whether the bytes begin the way a PDF does. Pages are cut by pdf-lib, which starts the file with it. */
export function hasPdfSignature(bytes: Uint8Array): boolean {
  return PDF_SIGNATURE.every((byte, index) => bytes[index] === byte);
}

/** Why a PDF has too many pages to store, or null when the count is acceptable. */
export function findPageCountProblem(pageCount: number): string | null {
  if (pageCount > PDF_MAX_PAGES) {
    return `This PDF has ${pageCount} pages. The most that can be stored is ${PDF_MAX_PAGES}.`;
  }
  return null;
}

/** The numbers from 1 to `pageCount` that are not in `storedPageNumbers`, in order. */
export function findMissingPages({
  pageCount,
  storedPageNumbers,
}: {
  pageCount: number;
  storedPageNumbers: number[];
}): number[] {
  const stored = new Set(storedPageNumbers);
  const missing: number[] = [];
  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
    if (!stored.has(pageNumber)) missing.push(pageNumber);
  }
  return missing;
}

/** Page numbers worded for a message: "5, 9, 12 and 3 more". */
function describePageNumbers(pageNumbers: number[]): string {
  const shown = pageNumbers.slice(0, 10);
  const restCount = pageNumbers.length - shown.length;
  const list = shown.join(", ");
  return restCount > 0 ? `${list} and ${restCount} more` : list;
}

/** Why an upload cannot be marked complete yet, or null when every page is stored. */
export function findCompletionProblem({
  pageCount,
  storedPageNumbers,
}: {
  pageCount: number;
  storedPageNumbers: number[];
}): string | null {
  const missing = findMissingPages({ pageCount, storedPageNumbers });
  if (missing.length === 0) return null;
  return `${missing.length} of ${pageCount} pages are not stored yet (${describePageNumbers(missing)}). Resume the upload to send them.`;
}

/**
 * Whether the next page still fits in the request being built. A request is full at the byte budget
 * or at the page cap, whichever comes first.
 */
export function fitsInBatch({
  batchBytes,
  batchPageCount,
  pageBytes,
}: {
  batchBytes: number;
  batchPageCount: number;
  pageBytes: number;
}): boolean {
  return batchPageCount < PDF_MAX_PAGES_PER_REQUEST && batchBytes + pageBytes <= PDF_REQUEST_BYTE_BUDGET;
}

/**
 * Why a chosen file cannot continue the unfinished upload `doc`, or null when it can. A page number
 * means nothing in a different file, so the name and the page count must both match.
 */
export function findResumeProblem({
  doc,
  fileName,
  pageCount,
}: {
  doc: StoredPdfDoc | undefined;
  fileName: string;
  pageCount: number;
}): string | null {
  if (doc === undefined) return "That PDF is no longer in the list.";
  if (doc.status === "complete") return "That PDF is already complete.";
  if (doc.fileName !== fileName) return `Choose the same file that was started (${doc.fileName}).`;
  if (doc.pageCount !== pageCount) {
    return `This file has ${pageCount} pages, but the unfinished upload has ${doc.pageCount}. Choose the same file that was started.`;
  }
  return null;
}

/** A range of pages, both ends included and counted from 1. */
export type PdfPageRange = {
  firstPage: number;
  lastPage: number;
};

/**
 * Why `firstPage` to `lastPage` cannot be read from a PDF of `pageCount` pages, or null when it can.
 * There is no cap on how many pages a range may hold: the PDF's own page count is the limit.
 */
export function findRangeProblem({
  firstPage,
  lastPage,
  pageCount,
}: PdfPageRange & { pageCount: number }): string | null {
  if (!Number.isInteger(firstPage) || !Number.isInteger(lastPage)) return "Page numbers must be whole numbers.";
  if (firstPage < 1) return "The first page is 1.";
  if (lastPage < firstPage) return "The last page cannot come before the first page.";
  if (lastPage > pageCount) return `This PDF has ${pageCount} pages.`;
  return null;
}

/** Where the browser fetches one stored page, as a PDF of its own. The GET route is api/[pdfKey]/[pageNumber]/route.ts. */
export function storedPdfPageUrl({ pdfKey, pageNumber }: { pdfKey: string; pageNumber: number }): string {
  return `/storedPDF/api/${pdfKey}/${pageNumber}`;
}

/** Where the browser fetches a range of a PDF, joined into one. The GET route is api/[pdfKey]/route.ts. */
export function storedPdfUrl({ pdfKey, firstPage, lastPage }: PdfPageRange & { pdfKey: string }): string {
  return `/storedPDF/api/${pdfKey}?from=${firstPage}&to=${lastPage}`;
}

/** Whether an upload is in flight, so a second one must not start. */
export function isUploadBusy(status: StoredPdfUploadStatus): boolean {
  return status === "preparing" || status === "uploading" || status === "stopping";
}

/** Turns the measured size of each page (index 0 is page 1) into the report the screen shows. */
export function summarizePageSizes({
  fileName,
  originalBytes,
  pageByteLengths,
  pageByteLimit,
  durationMs,
}: {
  fileName: string;
  originalBytes: number;
  pageByteLengths: number[];
  pageByteLimit: number;
  durationMs: number;
}): PdfSizeReport {
  const pageSizes: PdfPageSize[] = pageByteLengths.map((byteLength, index) => ({
    pageNumber: index + 1,
    byteLength,
  }));

  let piecesBytes = 0;
  let largestPage: PdfPageSize | null = null;
  for (const pageSize of pageSizes) {
    piecesBytes += pageSize.byteLength;
    if (largestPage === null || pageSize.byteLength > largestPage.byteLength) largestPage = pageSize;
  }

  return {
    fileName,
    pageCount: pageSizes.length,
    originalBytes,
    piecesBytes,
    growthRatio: originalBytes > 0 ? piecesBytes / originalBytes : 0,
    largestPage,
    oversizedPages: pageSizes.filter((pageSize) => pageSize.byteLength > pageByteLimit),
    durationMs,
  };
}
