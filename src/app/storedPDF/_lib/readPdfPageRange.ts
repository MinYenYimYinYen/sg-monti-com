import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { joinPdfPages } from "@/app/storedPDF/_lib/joinPdfPages";
import { findRangeProblem, type PdfPageRange } from "@/app/storedPDF/storedPdfLogic";
import { StoredPdfModel } from "@/app/storedPDF/StoredPdfModel";
import { StoredPdfPageModel } from "@/app/storedPDF/StoredPdfPageModel";

export type PdfPageRangeRead =
  | { ok: true; bytes: Uint8Array; fileName: string }
  | { ok: false; status: 400 | 404 | 409; message: string };

/**
 * Reads pages `firstPage` to `lastPage` of a stored PDF and joins them into one PDF. Server only. It
 * knows nothing about HTTP, so the range route and any server caller that needs a few pages of a PDF
 * (such as an AI tool) share it. It does not check a capability: the caller does.
 *
 * Only a complete PDF is read, and a missing page is reported, never skipped: a half-stored PDF would
 * otherwise come back as a shorter PDF with no sign that anything was left out.
 */
export async function readPdfPageRange({
  pdfKey,
  firstPage,
  lastPage,
}: PdfPageRange & { pdfKey: string }): Promise<PdfPageRangeRead> {
  await connectToMongoDB();
  const doc = await StoredPdfModel.findOne({ pdfKey }).lean();
  if (!doc) return { ok: false, status: 404, message: "PDF not found" };
  if (doc.status !== "complete") return { ok: false, status: 409, message: "This PDF is not fully uploaded" };

  const rangeProblem = findRangeProblem({ firstPage, lastPage, pageCount: doc.pageCount });
  if (rangeProblem !== null) return { ok: false, status: 400, message: rangeProblem };

  // Not lean: a hydrated document hands back `data` as a Buffer, where a lean read returns the driver's Binary wrapper.
  const pages = await StoredPdfPageModel.find({ pdfKey, pageNumber: { $gte: firstPage, $lte: lastPage } })
    .select({ pageNumber: 1, data: 1 })
    .sort({ pageNumber: 1 });

  // The pages come back sorted and each number is unique, so a gap shows as a page whose number is
  // not where the range says it should be.
  const hasEveryPage =
    pages.length === lastPage - firstPage + 1 && pages.every((page, index) => page.pageNumber === firstPage + index);
  if (!hasEveryPage) return { ok: false, status: 409, message: "Some pages of this PDF are missing" };

  const bytes = await joinPdfPages(pages.map((page) => page.data));
  return { ok: true, bytes, fileName: doc.fileName };
}
