import { PDF_REQUEST_BYTE_BUDGET } from "@/app/storedPDF/storedPdfConst";
import { formatPdfByteLength, hasPdfSignature } from "@/app/storedPDF/storedPdfLogic";
import type { StoredPdfPageUpload } from "@/app/storedPDF/StoredPdfTypes";

export type DecodedPdfPage = { pageNumber: number; bytes: Buffer };

export type PdfPagesCheck = { ok: true; pages: DecodedPdfPage[] } | { ok: false; message: string };

/**
 * Decodes the pages of one upload request and checks the bytes themselves: each page is in the PDF,
 * appears once, is not empty, is within the page limit and really starts like a PDF, and the request
 * as a whole is within the byte budget. It cannot tell a damaged PDF from a good one: that would mean
 * parsing it, and only a user holding `storedPdf.write` can send pages.
 */
export function checkPdfPagesUpload({
  pages,
  pageCount,
}: {
  pages: StoredPdfPageUpload[];
  pageCount: number;
}): PdfPagesCheck {
  const seenPageNumbers = new Set<number>();
  const decodedPages: DecodedPdfPage[] = [];
  let totalBytes = 0;

  for (const { pageNumber, dataBase64 } of pages) {
    if (pageNumber > pageCount) return { ok: false, message: `Page ${pageNumber} is outside this ${pageCount} page PDF.` };
    if (seenPageNumbers.has(pageNumber)) return { ok: false, message: `Page ${pageNumber} was sent twice.` };
    seenPageNumbers.add(pageNumber);

    const bytes = Buffer.from(dataBase64, "base64");
    if (bytes.length === 0) return { ok: false, message: `Page ${pageNumber} is empty.` };
    // A request's size, not the page limit: a bigger page is sent in parts (`putPagePart`).
    if (bytes.length > PDF_REQUEST_BYTE_BUDGET) {
      return {
        ok: false,
        message: `Page ${pageNumber} is larger than ${formatPdfByteLength(PDF_REQUEST_BYTE_BUDGET)}. Send it in parts.`,
      };
    }
    if (!hasPdfSignature(bytes)) return { ok: false, message: `Page ${pageNumber} is not a PDF.` };

    totalBytes += bytes.length;
    decodedPages.push({ pageNumber, bytes });
  }

  if (totalBytes > PDF_REQUEST_BYTE_BUDGET) {
    return { ok: false, message: `These pages are larger than ${formatPdfByteLength(PDF_REQUEST_BYTE_BUDGET)} together.` };
  }
  return { ok: true, pages: decodedPages };
}
