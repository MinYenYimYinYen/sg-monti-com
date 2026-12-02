import { PDFDocument } from "pdf-lib";

/**
 * Joins one-page PDFs, in the order given, into a single PDF. Server only, and free of database code
 * so that it can be tested and so that any caller with the page bytes can use it, such as an AI tool
 * that needs a few pages of a PDF as one file.
 *
 * Page content and links survive a join. Bookmarks, form fields and page labels do not: they belong
 * to the whole document, and each stored page is a document of its own.
 */
export async function joinPdfPages(pageBytes: Uint8Array[]): Promise<Uint8Array> {
  const joined = await PDFDocument.create();
  for (const bytes of pageBytes) {
    const piece = await PDFDocument.load(bytes);
    const copiedPages = await joined.copyPages(piece, piece.getPageIndices());
    for (const page of copiedPages) joined.addPage(page);
  }
  return joined.save();
}
