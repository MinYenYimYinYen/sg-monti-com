import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { removeStoredPdf } from "@/app/storedPDF/storedPdfSlice";
import type { PdfPageLoads, PdfPageRef } from "@/app/storedPDF/pageCache/pageCacheTypes";

// Which stored PDF pages the browser has or is fetching. Status only: the bytes are in
// pageCacheBytes.ts, outside the store. Nothing here is persisted, and leaving the page clears it.
// Written only by loadStoredPdfPagesThunk.ts, so that it stays in step with the cache.
type PageCacheState = {
  pageLoads: PdfPageLoads;
};

const initialState: PageCacheState = {
  pageLoads: {},
};

function removePages({ state, refs }: { state: PageCacheState; refs: PdfPageRef[] }) {
  for (const { pdfKey, pageNumber } of refs) {
    const loadsOfPdf = state.pageLoads[pdfKey];
    if (!loadsOfPdf) continue;
    delete loadsOfPdf[pageNumber];
    if (Object.keys(loadsOfPdf).length === 0) delete state.pageLoads[pdfKey];
  }
}

const pageCacheSlice = createSlice({
  name: "storedPdfPageCache",
  initialState,
  reducers: {
    pagesRequested(state, action: PayloadAction<{ pdfKey: string; pageNumbers: number[] }>) {
      const { pdfKey, pageNumbers } = action.payload;
      const loadsOfPdf = (state.pageLoads[pdfKey] ??= {});
      for (const pageNumber of pageNumbers) loadsOfPdf[pageNumber] = { status: "loading", failureMessage: null };
    },
    pageLoaded(state, action: PayloadAction<PdfPageRef>) {
      const { pdfKey, pageNumber } = action.payload;
      const loadsOfPdf = (state.pageLoads[pdfKey] ??= {});
      loadsOfPdf[pageNumber] = { status: "loaded", failureMessage: null };
    },
    pageFailed(state, action: PayloadAction<PdfPageRef & { failureMessage: string }>) {
      const { pdfKey, pageNumber, failureMessage } = action.payload;
      const loadsOfPdf = (state.pageLoads[pdfKey] ??= {});
      loadsOfPdf[pageNumber] = { status: "failed", failureMessage };
    },
    /** Pages the cache dropped, or that were deleted with their PDF, so the store never claims them. */
    pagesDropped(state, action: PayloadAction<PdfPageRef[]>) {
      removePages({ state, refs: action.payload });
    },
    cacheReset() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    // A deleted PDF's pages are no longer loaded. The bytes are dropped by `forgetStoredPdfPages`,
    // which the delete flow dispatches beside the remove thunk (this reducer cannot touch the cache).
    builder.addCase(removeStoredPdf.fulfilled, (state, action) => {
      for (const removal of action.payload.removed) {
        if (removal.entity !== "storedPdf") continue;
        for (const pdfKey of removal.keys) delete state.pageLoads[pdfKey];
      }
    });
  },
});

export const pageCacheActions = pageCacheSlice.actions;

export default pageCacheSlice.reducer;
