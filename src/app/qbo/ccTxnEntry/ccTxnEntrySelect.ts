import { createSelector } from "@reduxjs/toolkit";
import { AppState } from "@/store";
import { Grouper } from "@/lib/primatives/typeUtils/Grouper";
import { importCCTxnMappingSelect } from "@/app/qbo/importCCTxn/importCCTxnMappingSelect";
import { hasEntryDrafts, buildRowChanges } from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryDraftUtils";
import {
  buildEntryViews,
  pickUnmappedRows,
  sortEntryRowIds,
} from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryViewUtils";

// What the cardholder page shows, derived from the caller's own rows, the saved mappings and the
// unsaved drafts. A component reads one row's view with useSelector and shallowEqual, so a pick
// re-renders only the rows whose view changed. `myUnmappedRows` is also what the notification
// count reads (step 8).

const selectMyOpenRows = (state: AppState) => state.ccTxnEntry.myOpenRows;
const selectDrafts = (state: AppState) => state.ccTxnEntry.drafts;
const selectSaveStatus = (state: AppState) => state.ccTxnEntry.saveStatus;
const selectSaveFailures = (state: AppState) => state.ccTxnEntry.saveFailures;

const selectViewMap = createSelector(
  [selectMyOpenRows, selectDrafts, importCCTxnMappingSelect.merchantMappingMap],
  (rows, drafts, mappingMap) => buildEntryViews({ rows, drafts, mappingMap }),
);

const selectRowMap = createSelector([selectMyOpenRows], (rows) =>
  new Grouper(rows).toUniqueMap((row) => row.rowId),
);

const selectEntryView = (state: AppState, rowId: string) => selectViewMap(state).get(rowId);
const selectEntryRow = (state: AppState, rowId: string) => selectRowMap(state).get(rowId);

/** Row ids in display order. The list changes only when rows are added, removed or reordered. */
const selectDisplayRowIds = createSelector([selectMyOpenRows], sortEntryRowIds);

/** Rows still missing a vendor or an account in saved data (drafts do not count). */
const selectMyUnmappedRows = createSelector(
  [selectMyOpenRows, importCCTxnMappingSelect.merchantMappingMap],
  (rows, mappingMap) => pickUnmappedRows({ rows, mappingMap }),
);

const selectMyUnmappedCount = createSelector([selectMyUnmappedRows], (rows) => rows.length);

const selectRowChanges = createSelector([selectDrafts], buildRowChanges);

const selectHasDrafts = createSelector([selectDrafts], hasEntryDrafts);

/** Rows asking for help with a reason that needs a note and have none. Save stays off until they do. */
const selectRowIdsMissingNote = createSelector([selectViewMap], (viewMap) =>
  [...viewMap.values()].filter((view) => view.isMissingRequiredNote).map((view) => view.rowId),
);

const selectCanSave = createSelector(
  [selectHasDrafts, selectSaveStatus, selectRowIdsMissingNote],
  (hasDrafts, saveStatus, rowIdsMissingNote) =>
    hasDrafts && saveStatus !== "pending" && rowIdsMissingNote.length === 0,
);

export const ccTxnEntrySelect = {
  myOpenRows: selectMyOpenRows,
  drafts: selectDrafts,
  saveStatus: selectSaveStatus,
  saveFailures: selectSaveFailures,
  entryView: selectEntryView,
  entryRow: selectEntryRow,
  displayRowIds: selectDisplayRowIds,
  myUnmappedRows: selectMyUnmappedRows,
  myUnmappedCount: selectMyUnmappedCount,
  rowChanges: selectRowChanges,
  hasDrafts: selectHasDrafts,
  rowIdsMissingNote: selectRowIdsMissingNote,
  canSave: selectCanSave,
};
