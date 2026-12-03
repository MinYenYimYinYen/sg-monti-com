import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.studySection.docs;
const selectLoadedDeckKeys = (state: AppState) => state.studySection.loadedDeckKeys;
const selectRemovalReview = (state: AppState) => state.studySection.removalReview;

const selectDocByKey = createSelector(
  [selectDocs],
  (docs) => new Map(docs.map((doc) => [doc.sectionKey, doc] as const)),
);

/** Each loaded deck's sections in `sortOrder`. A deck with no sections, or not loaded, is absent: read it with `?? []`. */
const selectDocsByDeckKey = createSelector([selectDocs], (docs) => {
  const sectionsByDeckKey = new Map<string, typeof docs>();
  for (const doc of [...docs].sort((first, second) => first.sortOrder - second.sortOrder)) {
    const deckSections = sectionsByDeckKey.get(doc.deckKey) ?? [];
    deckSections.push(doc);
    sectionsByDeckKey.set(doc.deckKey, deckSections);
  }
  return sectionsByDeckKey;
});

export const studySectionSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
  docsByDeckKey: selectDocsByDeckKey,
  loadedDeckKeys: selectLoadedDeckKeys,
  removalReview: selectRemovalReview,
};
