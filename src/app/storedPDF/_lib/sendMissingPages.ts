import type { AppDispatch } from "@/store";
import { AppError } from "@/lib/errors/AppError";
import { bytesToBase64 } from "@/app/storedPDF/_lib/bytesToBase64";
import type { PdfPageSplitter } from "@/app/storedPDF/_lib/pdfPageSplitter";
import { retryUploadRequest, sendPagesWithRetry } from "@/app/storedPDF/_lib/sendPagesWithRetry";
import { yieldToBrowser } from "@/app/storedPDF/_lib/yieldToBrowser";
import { commitStoredPdfPage, putStoredPdfPagePart } from "@/app/storedPDF/storedPdfClient";
import { PDF_MAX_PAGE_BYTES, PDF_PART_BYTES } from "@/app/storedPDF/storedPdfConst";
import { fitsInBatch, formatPdfByteLength } from "@/app/storedPDF/storedPdfLogic";
import { splitIntoParts } from "@/app/storedPDF/storedPdfPartsLogic";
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
 * Sends a page too big for one request on its own: each part, then the commit that makes it a page.
 * Returns false when the user asked to stop, which takes effect between parts. The page is then not
 * stored, and resuming cuts it again and sends every part afresh: the parts of an earlier cut are
 * written over, because a new cut is not guaranteed to be byte for byte the old one.
 */
async function sendPageInParts({
  dispatch,
  getRunStatus,
  pdfKey,
  pageNumber,
  pieceBytes,
}: {
  dispatch: AppDispatch;
  getRunStatus: () => StoredPdfUploadStatus;
  pdfKey: string;
  pageNumber: number;
  pieceBytes: Uint8Array;
}): Promise<boolean> {
  const parts = splitIntoParts({ bytes: pieceBytes, partBytes: PDF_PART_BYTES });
  for (const [index, part] of parts.entries()) {
    if (getRunStatus() === "stopping") return false;
    await retryUploadRequest(() =>
      putStoredPdfPagePart({ pdfKey, pageNumber, partNumber: index + 1, dataBase64: bytesToBase64(part) }),
    );
    await yieldToBrowser();
  }
  await retryUploadRequest(() =>
    commitStoredPdfPage({ pdfKey, pageNumber, partCount: parts.length, byteLength: pieceBytes.length }),
  );
  dispatch(storedPdfActions.pagesStored(1));
  return true;
}

/**
 * Cuts each missing page, one at a time, and sends them in requests that stay inside the byte budget.
 * A page too big for one request is sent on its own, in parts. Only the pages of the request being built
 * are held in memory. Returns false when the user asked to stop, which takes effect between requests, so
 * nothing in flight is wasted.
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
        message: `Page ${pageNumber} is ${formatPdfByteLength(pieceBytes.length)}, over the ${formatPdfByteLength(PDF_MAX_PAGE_BYTES)} a page may be, so this PDF cannot be stored. Delete this unfinished PDF.`,
        type: "VALIDATION_ERROR",
        statusCode: 400,
      });
    }

    if (pieceBytes.length > PDF_PART_BYTES) {
      // Alone: the pages cut so far go first, so the order of what is stored stays the page order.
      if (batch.length > 0) {
        await flushBatch({ dispatch, pdfKey, batch });
        batch = [];
        batchBytes = 0;
        if (getRunStatus() === "stopping") return false;
      }
      const isSent = await sendPageInParts({ dispatch, getRunStatus, pdfKey, pageNumber, pieceBytes });
      if (!isSent || getRunStatus() === "stopping") return false;
      continue;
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
