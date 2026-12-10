import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";
import {
  cardCountByDeckKey,
  cardCountBySectionKey,
  countOpenComplaints,
  countOpenComplaintsByKey,
  sortCardsByOldestOpenComplaint,
} from "@/app/studyDecks/studySections/studyCards/studyCardLogic";

const selectSectionCardCounts = (state: AppState) => state.studyCard.sectionCardCounts;
const selectComplaintCardDocs = (state: AppState) => state.studyCard.complaintCards;
const selectDocs = (state: AppState) => state.studyCard.docs;
const selectLoadedDeckKeys = (state: AppState) => state.studyCard.loadedDeckKeys;
const selectRemovalReview = (state: AppState) => state.studyCard.removalReview;

const selectDocByKey = createSelector([selectDocs], (docs) => new Map(docs.map((doc) => [doc.cardKey, doc] as const)));

/**
 * Each section's cards in `sortOrder`, which counts within a section. A section with no cards, or
 * whose deck is not loaded, is absent: read it with `?? []`. There is no per-deck grouping on purpose:
 * a card's position means nothing outside its section, so a deck's cards are read section by section
 * (and in learning order through `orderCardsForStudy`).
 */
const selectDocsBySectionKey = createSelector([selectDocs], (docs) => {
  const cardsBySectionKey = new Map<string, typeof docs>();
  for (const doc of [...docs].sort((first, second) => first.sortOrder - second.sortOrder)) {
    const sectionCards = cardsBySectionKey.get(doc.sectionKey) ?? [];
    sectionCards.push(doc);
    cardsBySectionKey.set(doc.sectionKey, sectionCards);
  }
  return cardsBySectionKey;
});

/** Each section's card count from the last load. A section with no cards is absent: read it with `?? 0`. */
const selectCardCountBySectionKey = createSelector([selectSectionCardCounts], cardCountBySectionKey);

/** Each deck's card count from the last load. A deck with no cards is absent: read it with `?? 0`. */
const selectCardCountByDeckKey = createSelector([selectSectionCardCounts], cardCountByDeckKey);

/** Cards with an open learner complaint, the longest-waiting first. Empty for a user who cannot load them. */
// Wrapped, not passed directly: a generic function handed to `createSelector` can be inferred at its
// constraint, which would narrow the cards to `Pick<StudyCardDoc, "userComplaints">`.
const selectComplaintCards = createSelector([selectComplaintCardDocs], (cards) => sortCardsByOldestOpenComplaint(cards));

/** How many open complaints there are in all, for the tray's badge. */
const selectOpenComplaintCount = createSelector([selectComplaintCardDocs], countOpenComplaints);

/**
 * Open complaints under each deck, so a collapsed deck can show that a card inside it has a problem,
 * the way an editor marks a folder that contains an error. Absent means none: read it with `?? 0`.
 * Built from the cards `getComplaints` loaded, so it only fills for a user who may read them.
 */
const selectOpenComplaintCountByDeckKey = createSelector([selectComplaintCardDocs], (cards) =>
  countOpenComplaintsByKey({ cards, key: "deckKey" }),
);

/** Open complaints under each section, the same way as by deck. Absent means none. */
const selectOpenComplaintCountBySectionKey = createSelector([selectComplaintCardDocs], (cards) =>
  countOpenComplaintsByKey({ cards, key: "sectionKey" }),
);

export const studyCardSelect = {
  complaintCards: selectComplaintCards,
  openComplaintCount: selectOpenComplaintCount,
  openComplaintCountByDeckKey: selectOpenComplaintCountByDeckKey,
  openComplaintCountBySectionKey: selectOpenComplaintCountBySectionKey,
  cardCountBySectionKey: selectCardCountBySectionKey,
  cardCountByDeckKey: selectCardCountByDeckKey,
  docs: selectDocs,
  docByKey: selectDocByKey,
  docsBySectionKey: selectDocsBySectionKey,
  loadedDeckKeys: selectLoadedDeckKeys,
  removalReview: selectRemovalReview,
};
