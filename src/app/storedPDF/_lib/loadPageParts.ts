import { findPartsProblem } from "@/app/storedPDF/storedPdfPartsLogic";
import { StoredPdfPagePartModel } from "@/app/storedPDF/StoredPdfPagePartModel";

// Server only. The parts of pages that were stored in parts, read for a reader that needs the page's bytes.

export type PagePartsLoad =
  | { ok: true; partsByPageNumber: Map<number, Buffer[]> }
  | { ok: false; message: string };

/**
 * Reads the parts of `pages` (those whose `partCount` is above 0), in part order, as one list of buffers per
 * page. A page whose parts do not add up is reported, never returned short: a committed page can lose a
 * part only if something deleted it by hand, and a shorter file would look like a damaged PDF.
 */
export async function loadPageParts({
  pdfKey,
  pages,
}: {
  pdfKey: string;
  pages: { pageNumber: number; partCount: number; byteLength: number }[];
}): Promise<PagePartsLoad> {
  const partsByPageNumber = new Map<number, Buffer[]>();
  const partedPages = pages.filter((page) => page.partCount > 0);
  if (partedPages.length === 0) return { ok: true, partsByPageNumber };

  // Not lean: a hydrated document hands back `data` as a Buffer, where a lean read returns the driver's Binary wrapper.
  const parts = await StoredPdfPagePartModel.find({
    pdfKey,
    pageNumber: { $in: partedPages.map((page) => page.pageNumber) },
  })
    .select({ pageNumber: 1, partNumber: 1, byteLength: 1, data: 1 })
    .sort({ pageNumber: 1, partNumber: 1 });

  for (const page of partedPages) {
    const pageParts = parts.filter((part) => part.pageNumber === page.pageNumber && part.partNumber <= page.partCount);
    const problem = findPartsProblem({ partCount: page.partCount, parts: pageParts, byteLength: page.byteLength });
    if (problem !== null) return { ok: false, message: `Page ${page.pageNumber} is damaged. ${problem}` };
    partsByPageNumber.set(
      page.pageNumber,
      pageParts.map((part) => part.data),
    );
  }
  return { ok: true, partsByPageNumber };
}
