import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.equipmentClass.docs;

const selectDocByKey = createSelector(
  [selectDocs],
  (docs) => new Map(docs.map((doc) => [doc.classKey, doc] as const)),
);

export const equipmentClassSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
};
