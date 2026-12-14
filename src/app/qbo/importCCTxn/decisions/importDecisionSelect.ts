import { createSelector } from "@reduxjs/toolkit";
import { AppState } from "@/store";
import { Grouper } from "@/lib/primatives/typeUtils/Grouper";
import { qboAccountSelect } from "@/app/qbo/account/qboAccountSelect";
import { qboVendorSelect } from "@/app/qbo/vendor/qboVendorSelect";
import { importCCTxnMappingSelect } from "@/app/qbo/importCCTxn/importCCTxnMappingSelect";
import { importRowSelect } from "@/app/qbo/importCCTxn/rows/importRowSelect";
import { hasDraftChanges } from "@/app/qbo/importCCTxn/_lib/importDecisionDraftUtils";
import {
  collectReadyRowIds,
  planReviewRun,
  splitRowsNeedingInput,
} from "@/app/qbo/importCCTxn/_lib/importReviewRunUtils";
import {
  buildDecisionViews,
  sortRowIdsForDisplay,
  summarizeProgress,
} from "@/app/qbo/importCCTxn/_lib/importDecisionViewUtils";
import {
  buildSavePayload,
  isSavePayloadEmpty,
} from "@/app/qbo/importCCTxn/_lib/importDecisionSaveUtils";

// What the Map tab shows, derived from the draft, the pending rows and the saved mappings. A
// component reads one row's view with useSelector, so a pick anywhere re-renders only the rows
// whose view actually changed (compare with shallowEqual).

const selectDraft = (state: AppState) => state.importDecision.draft;
const selectSaveStatus = (state: AppState) => state.importDecision.saveStatus;
const selectSaveFailures = (state: AppState) => state.importDecision.saveFailures;

const selectViews = createSelector(
  [
    importRowSelect.editableRows,
    selectDraft,
    importCCTxnMappingSelect.merchantMappingMap,
    qboVendorSelect.vendorMap,
    qboAccountSelect.accountMap,
  ],
  (pendingRows, draft, merchantMappingMap, vendorMap, accountMap) =>
    buildDecisionViews({ pendingRows, draft, merchantMappingMap, vendorMap, accountMap }),
);

const selectRowViewMap = createSelector([selectViews], (views) => views.rowViews);
const selectFamilyViewMap = createSelector([selectViews], (views) => views.familyViews);

/** The transaction itself (description, date, amount), by row id. Pending and failed rows: the editable ones. */
const selectPendingRowMap = createSelector([importRowSelect.editableRows], (pendingRows) =>
  new Grouper(pendingRows).toUniqueMap((row) => row.rowId),
);

const selectRowView = (state: AppState, rowId: string) => selectRowViewMap(state).get(rowId);
const selectPendingRow = (state: AppState, rowId: string) => selectPendingRowMap(state).get(rowId);

/** Row ids in display order. The list changes only when rows are added, removed or reordered. */
const selectDisplayRowIds = createSelector([importRowSelect.editableRows], sortRowIdsForDisplay);

const selectProgress = createSelector([selectRowViewMap], summarizeProgress);

/** Every row the review page lists (pending, failed, unknown, posting), in display order. */
const selectReviewDisplayRowIds = createSelector([importRowSelect.reviewRows], sortRowIdsForDisplay);
/** The review list split into "Needs your input" (a cardholder's help flag) and the rest. */
const selectReviewGroups = createSelector([importRowSelect.reviewRows], splitRowsNeedingInput);
const selectReviewRowMap = createSelector([importRowSelect.reviewRows], (reviewRows) =>
  new Grouper(reviewRows).toUniqueMap((row) => row.rowId),
);
const selectReviewRow = (state: AppState, rowId: string) => selectReviewRowMap(state).get(rowId);

/** Rows ignored this session (handled in QuickBooks directly). Not saved until a post run. */
const selectIgnoredRowIds = createSelector([selectDraft], (draft) => new Set(draft.ignoredRowIds));

const selectSavePayload = createSelector(
  [
    importRowSelect.editableRows,
    importCCTxnMappingSelect.merchantMappingMap,
    selectDraft,
    selectViews,
  ],
  (pendingRows, merchantMappingMap, draft, views) =>
    buildSavePayload({ pendingRows, merchantMappingMap, draft, views }),
);

const selectHasChanges = createSelector(
  [selectDraft],
  (draft) => hasDraftChanges(draft),
);

/**
 * A partial save is allowed: rows that are not ready simply stay not ready to post. Save needs
 * only something to save.
 */
const selectCanSave = createSelector(
  [selectSavePayload, selectHasChanges, selectSaveStatus],
  (savePayload, hasChanges, saveStatus) =>
    hasChanges && !isSavePayloadEmpty(savePayload) && saveStatus !== "pending",
);

/**
 * What "Post N, dismiss M" would do right now. Posting works on stored data, so the page keeps
 * the button off while the draft has unsaved changes (see selectHasChanges).
 */
const selectRunPlan = createSelector(
  [importRowSelect.editableRows, selectRowViewMap, selectIgnoredRowIds],
  (editableRows, rowViews, ignoredRowIds) =>
    planReviewRun({
      rows: editableRows,
      readyRowIds: collectReadyRowIds(rowViews),
      ignoredRowIds,
    }),
);

export const importDecisionSelect = {
  draft: selectDraft,
  saveStatus: selectSaveStatus,
  saveFailures: selectSaveFailures,
  rowViewMap: selectRowViewMap,
  familyViewMap: selectFamilyViewMap,
  rowView: selectRowView,
  pendingRow: selectPendingRow,
  displayRowIds: selectDisplayRowIds,
  reviewDisplayRowIds: selectReviewDisplayRowIds,
  reviewGroups: selectReviewGroups,
  reviewRow: selectReviewRow,
  runPlan: selectRunPlan,
  progress: selectProgress,
  ignoredRowIds: selectIgnoredRowIds,
  savePayload: selectSavePayload,
  hasChanges: selectHasChanges,
  canSave: selectCanSave,
};
