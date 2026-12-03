import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.studyDeck.docs;
const selectRemovalReview = (state: AppState) => state.studyDeck.removalReview;

const selectDocByKey = createSelector([selectDocs], (docs) => new Map(docs.map((doc) => [doc.deckKey, doc] as const)));

/** Decks by title. A save or a rename leaves the stored list out of order, so a list shown to a person reads this. */
const selectDocsByTitle = createSelector([selectDocs], (docs) =>
  [...docs].sort((first, second) => first.title.localeCompare(second.title)),
);

export const studyDeckSelect = {
  docs: selectDocs,
  docsByTitle: selectDocsByTitle,
  docByKey: selectDocByKey,
  removalReview: selectRemovalReview,
};
