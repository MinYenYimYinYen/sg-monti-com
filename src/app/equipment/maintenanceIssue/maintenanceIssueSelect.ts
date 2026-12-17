import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.maintenanceIssue.docs;

const selectDocByKey = createSelector(
  [selectDocs],
  (docs) => new Map(docs.map((doc) => [doc.issueId, doc] as const)),
);

export const maintenanceIssueSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
};
