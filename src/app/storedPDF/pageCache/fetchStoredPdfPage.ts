import { refreshSession } from "@/lib/api/api";
import { storedPdfPageUrl } from "@/app/storedPDF/storedPdfLogic";
import type { PdfPageRef } from "@/app/storedPDF/pageCache/pageCacheTypes";

// The server answers these two routes with plain HTTP statuses and a plain-text reason, not the JSON
// envelope api() reads, so the browser's fetch is used directly. The session cookie goes with it.

/**
 * Fetches one stored page as a Blob. A 401 means the access token expired, so the session is
 * refreshed once and the page asked for again, as `StoredImage` does for a picture. Throws an Error
 * whose message is the server's reason, or a plain sentence for a network failure.
 */
export async function fetchStoredPdfPage(ref: PdfPageRef): Promise<Blob> {
  const url = storedPdfPageUrl(ref);

  let response = await fetchOnce(url);
  if (response.status === 401 && (await refreshSession())) response = await fetchOnce(url);

  if (!response.ok) {
    const reason = (await response.text()).trim();
    throw new Error(reason !== "" ? reason : `The page could not be loaded (${response.status}).`);
  }
  return response.blob();
}

async function fetchOnce(url: string): Promise<Response> {
  try {
    return await fetch(url);
  } catch {
    throw new Error("The page could not be loaded. Check your connection.");
  }
}
