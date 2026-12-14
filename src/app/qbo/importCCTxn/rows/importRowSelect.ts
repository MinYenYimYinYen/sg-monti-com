import { createSelector } from "@reduxjs/toolkit";
import { AppState } from "@/store";
import { Grouper } from "@/lib/primatives/typeUtils/Grouper";
import { countAutoSkipped, isRestorableSkip } from "@/app/qbo/importCCTxn/_lib/importSkipUtils";
import {
  isEditableStatus,
  isReviewableStatus,
} from "@/app/qbo/importCCTxn/_lib/importReviewRunUtils";

const selectOpenRows = (state: AppState) => state.importRow.openRows;
const selectFile = (state: AppState) => state.importRow.file;
const selectPreview = (state: AppState) => state.importRow.preview;
const selectConfirmedDuplicateRowNumbers = (state: AppState) =>
  state.importRow.confirmedDuplicateRowNumbers;
const selectCommitStatus = (state: AppState) => state.importRow.commitStatus;
const selectLastCommit = (state: AppState) => state.importRow.lastCommit;

const selectPendingRows = createSelector([selectOpenRows], (openRows) =>
  openRows.filter((row) => row.status === "pending"),
);

/** Rows whose vendor and account can still be edited: pending and failed. */
const selectEditableRows = createSelector([selectOpenRows], (openRows) =>
  openRows.filter((row) => isEditableStatus(row.status)),
);

/** Everything the review page lists: pending, failed, unknown and posting rows. */
const selectReviewRows = createSelector([selectOpenRows], (openRows) =>
  openRows.filter((row) => isReviewableStatus(row.status)),
);

const selectSkippedRows = createSelector([selectOpenRows], (openRows) =>
  openRows.filter((row) => row.status === "skipped"),
);

/** Skipped rows a person can bring back. Payments and refunds are not in this list. */
const selectRestorableSkippedRows = createSelector([selectSkippedRows], (skippedRows) =>
  skippedRows.filter(isRestorableSkip),
);

const selectAutoSkippedCount = createSelector([selectSkippedRows], countAutoSkipped);

const selectRowsNeedingAttention = createSelector([selectOpenRows], (openRows) =>
  openRows.filter((row) => row.status === "failed" || row.status === "unknown"),
);

/** Rows that may be posted: pending, or failed (certain not to be in QuickBooks). */
const selectPostableRows = createSelector([selectOpenRows], (openRows) =>
  openRows.filter((row) => row.status === "pending" || row.status === "failed"),
);

const selectUnknownRows = createSelector([selectOpenRows], (openRows) =>
  openRows.filter((row) => row.status === "unknown" || row.status === "posting"),
);

const selectPendingRowsByMerchantKey = createSelector([selectPendingRows], (pendingRows) =>
  new Grouper(pendingRows).groupBy((row) => row.merchantKey).toMap(),
);

const selectConfirmedDuplicateRowNumberSet = createSelector(
  [selectConfirmedDuplicateRowNumbers],
  (rowNumbers) => new Set(rowNumbers),
);

export const importRowSelect = {
  openRows: selectOpenRows,
  pendingRows: selectPendingRows,
  editableRows: selectEditableRows,
  reviewRows: selectReviewRows,
  skippedRows: selectSkippedRows,
  restorableSkippedRows: selectRestorableSkippedRows,
  autoSkippedCount: selectAutoSkippedCount,
  rowsNeedingAttention: selectRowsNeedingAttention,
  postableRows: selectPostableRows,
  unknownRows: selectUnknownRows,
  pendingRowsByMerchantKey: selectPendingRowsByMerchantKey,
  file: selectFile,
  preview: selectPreview,
  confirmedDuplicateRowNumbers: selectConfirmedDuplicateRowNumbers,
  confirmedDuplicateRowNumberSet: selectConfirmedDuplicateRowNumberSet,
  commitStatus: selectCommitStatus,
  lastCommit: selectLastCommit,
};
