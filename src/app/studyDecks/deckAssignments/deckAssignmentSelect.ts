import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.deckAssignment.docs;
const selectRemovalReview = (state: AppState) => state.deckAssignment.removalReview;
const selectSaveNotice = (state: AppState) => state.deckAssignment.saveNotice;

const selectDocByKey = createSelector(
  [selectDocs],
  (docs) => new Map(docs.map((doc) => [doc.assignmentKey, doc] as const)),
);

/**
 * Each user's assignments. A user with none is absent: read it with `?? []`. The screen that
 * assigns a deck uses this to warn that the user already has it, and to name the assignment to
 * replace.
 */
const selectDocsByUserName = createSelector([selectDocs], (docs) => {
  const assignmentsByUserName = new Map<string, typeof docs>();
  for (const doc of docs) {
    const userAssignments = assignmentsByUserName.get(doc.userName) ?? [];
    userAssignments.push(doc);
    assignmentsByUserName.set(doc.userName, userAssignments);
  }
  return assignmentsByUserName;
});

export const deckAssignmentSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
  docsByUserName: selectDocsByUserName,
  removalReview: selectRemovalReview,
  saveNotice: selectSaveNotice,
};
