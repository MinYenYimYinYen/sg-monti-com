import type { AppDispatch, AppThunk } from "@/store";
import { PDF_PAGE_FETCH_CONCURRENCY } from "@/app/storedPDF/storedPdfConst";
import { fetchStoredPdfPage } from "@/app/storedPDF/pageCache/fetchStoredPdfPage";
import { forgetPdfPageBlobs, rememberPageBlob } from "@/app/storedPDF/pageCache/pageCacheBytes";
import { chunkList, findPageLoad, findPagesToLoad } from "@/app/storedPDF/pageCache/pageCacheLogic";
import { pageCacheSelect } from "@/app/storedPDF/pageCache/pageCacheSelect";
import { pageCacheActions } from "@/app/storedPDF/pageCache/pageCacheSlice";
import type { PdfPageRef } from "@/app/storedPDF/pageCache/pageCacheTypes";

// The one place that writes both the page cache (the bytes) and the store (which pages are loaded),
// so the two stay in step. A plain thunk rather than `createStandardThunk`, because the bytes must
// never be in an action, and because a load is not an API call: the browser's fetch reads the page
// route directly (see fetchStoredPdfPage.ts). A page's failure is recorded on that page, and shown by
// whatever shows the page, so nothing here throws or toasts.

type LoadRange = {
  pdfKey: string;
  firstPage: number;
  lastPage: number;
  /** Pages on screen. They are never dropped to make room, even if they were used long ago. */
  protectedPageNumbers?: number[];
};

async function loadOnePage({
  ref,
  protectedRefs,
  dispatch,
}: {
  ref: PdfPageRef;
  protectedRefs: PdfPageRef[];
  dispatch: AppDispatch;
}): Promise<void> {
  try {
    const blob = await fetchStoredPdfPage(ref);
    // Remembered before `pageLoaded`, so a page is never "loaded" without its bytes. Anything it
    // pushed out of the cache is dropped from the store in the same step.
    const evicted = rememberPageBlob({ ref, blob, protectedRefs });
    if (evicted.length > 0) dispatch(pageCacheActions.pagesDropped(evicted));
    dispatch(pageCacheActions.pageLoaded(ref));
  } catch (e) {
    const failureMessage = e instanceof Error ? e.message : "The page could not be loaded.";
    dispatch(pageCacheActions.pageFailed({ ...ref, failureMessage }));
  }
}

/**
 * Fetches the pages of a range that are not already loaded or loading, `PDF_PAGE_FETCH_CONCURRENCY`
 * at a time. Safe to call again for the same or an overlapping range. Resolves when every page it
 * took on has loaded or failed. Used to show a range, and to fetch ahead of the page on screen.
 */
export const loadStoredPdfPages =
  ({ pdfKey, firstPage, lastPage, protectedPageNumbers = [] }: LoadRange): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const pageNumbers = findPagesToLoad({
      pageLoads: pageCacheSelect.pageLoads(getState()),
      pdfKey,
      firstPage,
      lastPage,
    });
    if (pageNumbers.length === 0) return;

    // Claimed now, before any fetch, so an overlapping call made while these load skips them.
    dispatch(pageCacheActions.pagesRequested({ pdfKey, pageNumbers }));

    const protectedRefs = protectedPageNumbers.map((pageNumber) => ({ pdfKey, pageNumber }));
    for (const group of chunkList({ list: pageNumbers, size: PDF_PAGE_FETCH_CONCURRENCY })) {
      await Promise.all(group.map((pageNumber) => loadOnePage({ ref: { pdfKey, pageNumber }, protectedRefs, dispatch })));
    }
  };

/**
 * Drops every page of a PDF, from the cache and from the store. For when the PDF is deleted: the
 * cache cannot hear about that on its own.
 */
export const forgetStoredPdfPages =
  (pdfKey: string): AppThunk =>
  (dispatch) => {
    dispatch(pageCacheActions.pagesDropped(forgetPdfPageBlobs(pdfKey)));
  };

/**
 * Fetches one page again. For a failed page (a Retry button), and for a page the store calls loaded
 * but the cache does not hold (a hot reload wipes the cache module but not the store, so a screen
 * peeks the cache before it draws and calls this on a miss). Drops the store's claim first, so the
 * page counts as not loaded.
 * A page that is loading is left alone, so a double press fetches it once.
 */
export const reloadStoredPdfPage =
  (ref: PdfPageRef): AppThunk<Promise<void>> =>
  async (dispatch, getState) => {
    const current = findPageLoad({ pageLoads: pageCacheSelect.pageLoads(getState()), ...ref });
    if (current?.status === "loading") return;
    dispatch(pageCacheActions.pagesDropped([ref]));
    await dispatch(
      loadStoredPdfPages({
        pdfKey: ref.pdfKey,
        firstPage: ref.pageNumber,
        lastPage: ref.pageNumber,
        protectedPageNumbers: [ref.pageNumber],
      }),
    );
  };
