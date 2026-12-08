import { PDF_UPLOAD_ATTEMPTS } from "@/app/storedPDF/storedPdfConst";
import { putStoredPdfPages } from "@/app/storedPDF/storedPdfClient";
import type { StoredPdfPageUpload } from "@/app/storedPDF/StoredPdfTypes";

/**
 * Runs one upload request, trying again after a failure. A repeat is safe for every upload op: pages are
 * stored insert-only, a part is written over by the same bytes, and a commit of a stored page changes
 * nothing. After the last attempt the last error is thrown, which ends the upload: the PDF stays
 * `uploading`, and choosing the same file again sends only what is missing.
 */
export async function retryUploadRequest<Result>(send: () => Promise<Result>): Promise<Result> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= PDF_UPLOAD_ATTEMPTS; attempt++) {
    try {
      return await send();
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}

/** Sends one request's pages, with the retry above. */
export async function sendPagesWithRetry({
  pdfKey,
  pages,
}: {
  pdfKey: string;
  pages: StoredPdfPageUpload[];
}): Promise<void> {
  await retryUploadRequest(() => putStoredPdfPages({ pdfKey, pages }));
}
