import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.studyDeck.docs;
const selectRemovalReview = (state: AppState) => state.studyDeck.removalReview;

const selectDocByKey = createSelector([selectDocs], (docs) => new Map(docs.map((doc) => [doc.deckKey, doc] as const)));

export const studyDeckSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
  removalReview: selectRemovalReview,
};
