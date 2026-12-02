import type { AppState } from "@/store";

// A selector that takes arguments is a plain function of the state. Each returns an existing object
// from the store (or a primitive), so a component that uses one re-renders only when that page changes.

const selectPageLoads = (state: AppState) => state.storedPdfPageCache.pageLoads;

export const pageCacheSelect = {
  pageLoads: selectPageLoads,
};
