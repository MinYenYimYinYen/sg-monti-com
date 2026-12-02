import type { AppDispatch } from "@/store";
import { AppError } from "@/lib/errors/AppError";
import { bytesToBase64 } from "@/app/storedPDF/_lib/bytesToBase64";
import type { PdfPageSplitter } from "@/app/storedPDF/_lib/pdfPageSplitter";
import { sendPagesWithRetry } from "@/app/storedPDF/_lib/sendPagesWithRetry";
import { yieldToBrowser } from "@/app/storedPDF/_lib/yieldToBrowser";
import { PDF_MAX_PAGE_BYTES } from "@/app/storedPDF/storedPdfConst";
import { fitsInBatch, formatPdfByteLength } from "@/app/storedPDF/storedPdfLogic";
import { storedPdfActions } from "@/app/storedPDF/storedPdfSlice";
import type { StoredPdfPageUpload, StoredPdfUploadStatus } from "@/app/storedPDF/StoredPdfTypes";

/** Sends the pages cut so far as one request, then records them as stored. The caller drops them. */
async function flushBatch({
  dispatch,
  pdfKey,
  batch,
}: {
  dispatch: AppDispatch;
  pdfKey: string;
  batch: StoredPdfPageUpload[];
}): Promise<void> {
  await sendPagesWithRetry({ pdfKey, pages: batch });
  dispatch(storedPdfActions.pagesStored(batch.length));
}

/**
 * Cuts each missing page, one at a time, and sends them in requests that stay inside the byte budget.
 * Only the pages of the request being built are held in memory. Returns false when the user asked to
 * stop, which takes effect between requests, so nothing in flight is wasted.
 */
export async function sendMissingPages({
  dispatch,
  getRunStatus,
  pdfKey,
  splitter,
  missingPages,
}: {
  dispatch: AppDispatch;
  getRunStatus: () => StoredPdfUploadStatus;
  pdfKey: string;
  splitter: PdfPageSplitter;
  missingPages: number[];
}): Promise<boolean> {
  let batch: StoredPdfPageUpload[] = [];
  let batchBytes = 0;

  for (const pageNumber of missingPages) {
    const pieceBytes = await splitter.cutPage(pageNumber);
    if (pieceBytes.length > PDF_MAX_PAGE_BYTES) {
      throw new AppError({
        message: `Page ${pageNumber} is ${formatPdfByteLength(pieceBytes.length)}, over the ${formatPdfByteLength(PDF_MAX_PAGE_BYTES)} a page may be. Delete this unfinished PDF.`,
        type: "VALIDATION_ERROR",
        statusCode: 400,
      });
    }

    if (batch.length > 0 && !fitsInBatch({ batchBytes, batchPageCount: batch.length, pageBytes: pieceBytes.length })) {
      await flushBatch({ dispatch, pdfKey, batch });
      batch = [];
      batchBytes = 0;
      if (getRunStatus() === "stopping") return false;
    }

    batch.push({ pageNumber, dataBase64: bytesToBase64(pieceBytes) });
    batchBytes += pieceBytes.length;
    await yieldToBrowser();
  }

  if (batch.length > 0) await flushBatch({ dispatch, pdfKey, batch });
  return getRunStatus() !== "stopping";
}
