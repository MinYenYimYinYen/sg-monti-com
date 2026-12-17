import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.part.docs;

const selectDocByKey = createSelector([selectDocs], (docs) => new Map(docs.map((doc) => [doc.partKey, doc] as const)));

export const partSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
};
