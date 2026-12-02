import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.studyCard.docs;
const selectLoadedDeckKeys = (state: AppState) => state.studyCard.loadedDeckKeys;
const selectRemovalReview = (state: AppState) => state.studyCard.removalReview;

const selectDocByKey = createSelector([selectDocs], (docs) => new Map(docs.map((doc) => [doc.cardKey, doc] as const)));

/** Each loaded deck's cards in `sortOrder`. A deck with no cards, or not loaded, is absent: read it with `?? []`. */
const selectDocsByDeckKey = createSelector([selectDocs], (docs) => {
  const cardsByDeckKey = new Map<string, typeof docs>();
  for (const doc of [...docs].sort((first, second) => first.sortOrder - second.sortOrder)) {
    const deckCards = cardsByDeckKey.get(doc.deckKey) ?? [];
    deckCards.push(doc);
    cardsByDeckKey.set(doc.deckKey, deckCards);
  }
  return cardsByDeckKey;
});

export const studyCardSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
  docsByDeckKey: selectDocsByDeckKey,
  loadedDeckKeys: selectLoadedDeckKeys,
  removalReview: selectRemovalReview,
};
