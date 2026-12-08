import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { loadPageParts } from "@/app/storedPDF/_lib/loadPageParts";
import { findRangeProblem, type PdfPageRange } from "@/app/storedPDF/storedPdfLogic";
import { StoredPdfModel } from "@/app/storedPDF/StoredPdfModel";
import { StoredPdfPageModel } from "@/app/storedPDF/StoredPdfPageModel";

export type StoredPdfPageBytes = { pageNumber: number; data: Buffer };

export type PdfPagesRead =
  | { ok: true; pages: StoredPdfPageBytes[]; fileName: string }
  | { ok: false; status: 400 | 404 | 409; message: string };

/**
 * Reads pages `firstPage` to `lastPage` of a stored PDF and hands them back as they are stored, one
 * one-page PDF each, in page order. Server only. It knows nothing about HTTP, so `readPdfPageRange`
 * (which joins them) and any server caller that wants the pages apart (such as an AI that cites a page
 * number per document) share it. It does not check a capability: the caller does.
 *
 * Only a complete PDF is read, and a missing page is reported, never skipped: a half-stored PDF would
 * otherwise come back as fewer pages with no sign that anything was left out.
 */
export async function readPdfPages({
  pdfKey,
  firstPage,
  lastPage,
}: PdfPageRange & { pdfKey: string }): Promise<PdfPagesRead> {
  await connectToMongoDB();
  const doc = await StoredPdfModel.findOne({ pdfKey }).lean();
  if (!doc) return { ok: false, status: 404, message: "PDF not found" };
  if (doc.status !== "complete") return { ok: false, status: 409, message: "This PDF is not fully uploaded" };

  const rangeProblem = findRangeProblem({ firstPage, lastPage, pageCount: doc.pageCount });
  if (rangeProblem !== null) return { ok: false, status: 400, message: rangeProblem };

  // Not lean: a hydrated document hands back `data` as a Buffer, where a lean read returns the driver's Binary wrapper.
  const pages = await StoredPdfPageModel.find({ pdfKey, pageNumber: { $gte: firstPage, $lte: lastPage } })
    .select({ pageNumber: 1, byteLength: 1, partCount: 1, data: 1 })
    .sort({ pageNumber: 1 });

  // The pages come back sorted and each number is unique, so a gap shows as a page whose number is
  // not where the range says it should be.
  const hasEveryPage =
    pages.length === lastPage - firstPage + 1 && pages.every((page, index) => page.pageNumber === firstPage + index);
  if (!hasEveryPage) return { ok: false, status: 409, message: "Some pages of this PDF are missing" };

  // A page too big for one document is put back together from its parts, so a caller gets the same
  // one-page PDF either way.
  const loadedParts = await loadPageParts({ pdfKey, pages });
  if (!loadedParts.ok) return { ok: false, status: 409, message: loadedParts.message };

  const pageBytes: StoredPdfPageBytes[] = [];
  for (const page of pages) {
    const parts = loadedParts.partsByPageNumber.get(page.pageNumber);
    const data = parts !== undefined ? Buffer.concat(parts) : page.data;
    // A page with neither is not one that was stored whole or in parts.
    if (data === undefined) return { ok: false, status: 409, message: "Some pages of this PDF are missing" };
    pageBytes.push({ pageNumber: page.pageNumber, data });
  }
  return { ok: true, pages: pageBytes, fileName: doc.fileName };
}
