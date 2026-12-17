import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.equipment.docs;

const selectDocByKey = createSelector(
  [selectDocs],
  (docs) => new Map(docs.map((doc) => [doc.equipmentKey, doc] as const)),
);

export const equipmentSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
};
