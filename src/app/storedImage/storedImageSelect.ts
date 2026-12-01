import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.storedImage.docs;
const selectRemovalReview = (state: AppState) => state.storedImage.removalReview;

const selectDocByKey = createSelector([selectDocs], (docs) => new Map(docs.map((doc) => [doc.imageKey, doc] as const)));

export const storedImageSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
  removalReview: selectRemovalReview,
};
