import { createSelector } from "@reduxjs/toolkit";
import type { AppState } from "@/store";

const selectDocs = (state: AppState) => state.storedPdf.docs;
const selectRemovalReview = (state: AppState) => state.storedPdf.removalReview;
const selectUploadRun = (state: AppState) => state.storedPdf.uploadRun;

const selectDocByKey = createSelector([selectDocs], (docs) => new Map(docs.map((doc) => [doc.pdfKey, doc] as const)));

export const storedPdfSelect = {
  docs: selectDocs,
  docByKey: selectDocByKey,
  removalReview: selectRemovalReview,
  uploadRun: selectUploadRun,
};
