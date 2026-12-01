import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectQueuedImages = (state: AppState) => state.pastedImage.queuedImages;
const selectEncodingCount = (state: AppState) => state.pastedImage.encodingCount;
const selectProblem = (state: AppState) => state.pastedImage.problem;

const selectIsEncoding = createSelector([selectEncodingCount], (encodingCount) => encodingCount > 0);

/** Pictures that can still be saved: waiting, or failed and worth another try. */
const selectSavableImages = createSelector([selectQueuedImages], (queuedImages) =>
  queuedImages.filter((queuedImage) => queuedImage.status === "queued" || queuedImage.status === "failed"),
);

const selectHasStoredImages = createSelector([selectQueuedImages], (queuedImages) =>
  queuedImages.some((queuedImage) => queuedImage.status === "stored"),
);

export const pastedImageSelect = {
  queuedImages: selectQueuedImages,
  isEncoding: selectIsEncoding,
  problem: selectProblem,
  savableImages: selectSavableImages,
  hasStoredImages: selectHasStoredImages,
};
