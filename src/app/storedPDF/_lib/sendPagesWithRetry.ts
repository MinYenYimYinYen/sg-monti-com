import { PDF_UPLOAD_ATTEMPTS } from "@/app/storedPDF/storedPdfConst";
import { putStoredPdfPages } from "@/app/storedPDF/storedPdfClient";
import type { StoredPdfPageUpload } from "@/app/storedPDF/StoredPdfTypes";

/**
 * Sends one request's pages, trying again after a failure. A repeat is safe because the route stores
 * each page insert-only. After the last attempt the last error is thrown, which ends the upload: the
 * PDF stays `uploading`, and choosing the same file again sends only what is missing.
 */
export async function sendPagesWithRetry({
  pdfKey,
  pages,
}: {
  pdfKey: string;
  pages: StoredPdfPageUpload[];
}): Promise<void> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= PDF_UPLOAD_ATTEMPTS; attempt++) {
    try {
      await putStoredPdfPages({ pdfKey, pages });
      return;
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError;
}
