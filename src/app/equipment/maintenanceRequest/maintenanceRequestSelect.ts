import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.maintenanceRequest.docs;

const selectDocByKey = createSelector(
  [selectDocs],
  (docs) => new Map(docs.map((doc) => [doc.requestId, doc] as const)),
);

export const maintenanceRequestSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
};
