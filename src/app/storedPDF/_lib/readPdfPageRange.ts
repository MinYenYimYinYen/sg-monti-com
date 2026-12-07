import { joinPdfPages } from "@/app/storedPDF/_lib/joinPdfPages";
import { readPdfPages } from "@/app/storedPDF/_lib/readPdfPages";
import type { PdfPageRange } from "@/app/storedPDF/storedPdfLogic";

export type PdfPageRangeRead =
  | { ok: true; bytes: Uint8Array; fileName: string }
  | { ok: false; status: 400 | 404 | 409; message: string };

/**
 * Reads pages `firstPage` to `lastPage` of a stored PDF and joins them into one PDF. Server only. It
 * knows nothing about HTTP, so the range route and any server caller that needs a few pages of a PDF
 * as one file share it. It does not check a capability: the caller does. The reading, and the checks
 * that a PDF is complete and has every page, are `readPdfPages`.
 */
export async function readPdfPageRange({
  pdfKey,
  firstPage,
  lastPage,
}: PdfPageRange & { pdfKey: string }): Promise<PdfPageRangeRead> {
  const read = await readPdfPages({ pdfKey, firstPage, lastPage });
  if (!read.ok) return read;

  const bytes = await joinPdfPages(read.pages.map((page) => page.data));
  return { ok: true, bytes, fileName: read.fileName };
}