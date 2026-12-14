import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { CcTxnEntryContract } from "@/app/qbo/ccTxnEntry/api/CcTxnEntryContract";
import { CardholderFlagReason, ImportRow } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { EntryFailure, RowEntryDraft } from "@/app/qbo/ccTxnEntry/types/CcTxnEntryTypes";
import {
  clearDraftField,
  DraftField,
  dropDraftsForMissingRows,
  emptyEntryDrafts,
  keepRefusedDrafts,
  setDraftField,
  setDraftFlag,
} from "@/app/qbo/ccTxnEntry/_lib/ccTxnEntryDraftUtils";

const API_PATH = "/qbo/ccTxnEntry/api";

const getMyOpenRows = createStandardThunk<CcTxnEntryContract, "getMyOpenRows">({
  typePrefix: "ccTxnEntry/getMyOpenRows",
  apiPath: API_PATH,
  opName: "getMyOpenRows",
});
// Not deduplicated on purpose: a save writes, and what it sends is the person's latest.
const saveMyEntries = createStandardThunk<CcTxnEntryContract, "saveMyEntries">({
  typePrefix: "ccTxnEntry/saveMyEntries",
  apiPath: API_PATH,
  opName: "saveMyEntries",
});
const clearMyEntry = createStandardThunk<CcTxnEntryContract, "clearMyEntry">({
  typePrefix: "ccTxnEntry/clearMyEntry",
  apiPath: API_PATH,
  opName: "clearMyEntry",
});

export type CcTxnEntrySaveStatus = "idle" | "pending" | "success" | "error";

type CcTxnEntryState = {
  /** The caller's own pending charges, mapped and unmapped. */
  myOpenRows: ImportRow[];
  /** What the person did this session and has not saved. */
  drafts: RowEntryDraft[];
  saveStatus: CcTxnEntrySaveStatus;
  /** Rows the last save refused. Their drafts stay, so the person can fix them. */
  saveFailures: EntryFailure[];
};

const initialState: CcTxnEntryState = {
  myOpenRows: [],
  drafts: emptyEntryDrafts,
  saveStatus: "idle",
  saveFailures: [],
};

function replaceRow(state: CcTxnEntryState, saved: ImportRow) {
  const index = state.myOpenRows.findIndex((row) => row.rowId === saved.rowId);
  if (index !== -1) state.myOpenRows[index] = saved;
}

const ccTxnEntrySlice = createSlice({
  name: "ccTxnEntry",
  initialState,
  reducers: {
    setDraftValue(
      state,
      action: PayloadAction<{
        rowId: string;
        merchantKey: string;
        field: DraftField;
        value: string;
      }>,
    ) {
      state.drafts = setDraftField({ drafts: state.drafts, ...action.payload });
      state.saveStatus = "idle";
    },
    setDraftFlagReason(
      state,
      action: PayloadAction<{
        rowId: string;
        merchantKey: string;
        flagReason: CardholderFlagReason | null;
      }>,
    ) {
      state.drafts = setDraftFlag({ drafts: state.drafts, ...action.payload });
      state.saveStatus = "idle";
    },
    clearDraftValue(state, action: PayloadAction<{ rowId: string; field: DraftField }>) {
      state.drafts = clearDraftField({ drafts: state.drafts, ...action.payload });
      state.saveStatus = "idle";
    },
    discardDrafts(state) {
      state.drafts = emptyEntryDrafts;
      state.saveFailures = [];
      state.saveStatus = "idle";
    },
    resetSaveStatus(state) {
      state.saveStatus = "idle";
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getMyOpenRows.fulfilled, (state, action) => {
      state.myOpenRows = action.payload;
      // A row that left the list (posted or dismissed) has nothing left to draft.
      state.drafts = dropDraftsForMissingRows({
        drafts: state.drafts,
        rowIds: new Set(action.payload.map((row) => row.rowId)),
      });
    });
    builder.addCase(saveMyEntries.pending, (state) => {
      state.saveStatus = "pending";
      state.saveFailures = [];
    });
    builder.addCase(saveMyEntries.fulfilled, (state, action) => {
      const { rows, failures } = action.payload;
      for (const saved of rows) replaceRow(state, saved);
      state.drafts = keepRefusedDrafts({
        drafts: state.drafts,
        refusedRowIds: failures.map((failure) => failure.rowId),
      });
      state.saveFailures = failures;
      state.saveStatus = failures.length === 0 ? "success" : "error";
    });
    builder.addCase(saveMyEntries.rejected, (state) => {
      state.saveStatus = "error";
    });
    builder.addCase(clearMyEntry.fulfilled, (state, action) => {
      replaceRow(state, action.payload);
      state.drafts = state.drafts.filter((draft) => draft.rowId !== action.payload.rowId);
    });
  },
});

export const ccTxnEntryActions = {
  ...ccTxnEntrySlice.actions,
  getMyOpenRows,
  saveMyEntries,
  clearMyEntry,
};
export const ccTxnEntryReducer = ccTxnEntrySlice.reducer;
