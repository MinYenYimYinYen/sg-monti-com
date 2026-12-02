// Browser side of cutting a PDF into one-page PDFs. pdf-lib is imported on demand so the library
// only loads when someone actually opens a file. Pages are cut one at a time, on request, and the
// caller drops each piece after using it: a 454 page file never has 454 pieces in memory at once.
// Page numbers are 1-based.

export type PdfPageSplitter = {
  pageCount: number;
  /** The page as a PDF of its own. Carries its own copy of the fonts and images it uses. */
  cutPage: (pageNumber: number) => Promise<Uint8Array>;
};

/**
 * Opens the file once. Throws an Error with a plain-language message when it cannot be read, such
 * as a password-protected or damaged PDF, so the screen can show it as is.
 */
export async function openPdfForSplitting(fileBytes: ArrayBuffer): Promise<PdfPageSplitter> {
  const { PDFDocument } = await import("pdf-lib");

  let source: Awaited<ReturnType<typeof PDFDocument.load>>;
  try {
    source = await PDFDocument.load(fileBytes);
  } catch {
    throw new Error("This PDF could not be read. It may be password protected or damaged.");
  }
  const pageCount = source.getPageCount();
  if (pageCount === 0) throw new Error("This PDF has no pages.");

  async function cutPage(pageNumber: number): Promise<Uint8Array> {
    if (pageNumber < 1 || pageNumber > pageCount) {
      throw new Error(`Page ${pageNumber} is outside this ${pageCount} page PDF.`);
    }
    const piece = await PDFDocument.create();
    const [copiedPage] = await piece.copyPages(source, [pageNumber - 1]);
    piece.addPage(copiedPage);
    return piece.save();
  }

  return { pageCount, cutPage };
}
