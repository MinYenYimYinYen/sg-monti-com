import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { ImportPostContract } from "@/app/qbo/importCCTxn/post/api/ImportPostContract";
import { PostRowsResult, RowsPreview } from "@/app/qbo/importCCTxn/types/ImportRowTypes";
import { settledRun } from "@/app/qbo/importCCTxn/_lib/importBatchRunUtils";

const API_PATH = "/qbo/importCCTxn/post/api";

const previewRows = createStandardThunk<ImportPostContract, "previewRows">({
  typePrefix: "importPost/previewRows",
  apiPath: API_PATH,
  opName: "previewRows",
});
const postRows = createStandardThunk<ImportPostContract, "postRows">({
  typePrefix: "importPost/postRows",
  apiPath: API_PATH,
  opName: "postRows",
});
const reconcileRow = createStandardThunk<ImportPostContract, "reconcileRow">({
  typePrefix: "importPost/reconcileRow",
  apiPath: API_PATH,
  opName: "reconcileRow",
});

type ImportPostState = {
  /** What posting the review page's ready rows would send, and the confirmation that shows it. */
  rowsPreview: RowsPreview | null;
  /**
   * The rows the person ignored when they started this run. Kept with the preview, so what they
   * confirm is exactly what is dismissed, even if they change something behind the dialog.
   */
  runDismissRowIds: string[];
  /** The last posting or reconciling run, shown to the user until dismissed. */
  lastRun: PostRowsResult | null;
};

const initialState: ImportPostState = {
  rowsPreview: null,
  runDismissRowIds: [],
  lastRun: null,
};

const importPostSlice = createSlice({
  name: "importPost",
  initialState,
  reducers: {
    setRunDismissRowIds(state, action: PayloadAction<string[]>) {
      state.runDismissRowIds = action.payload;
    },
    closeRowsPreview(state) {
      state.rowsPreview = null;
      state.runDismissRowIds = [];
    },
    clearResults(state) {
      state.lastRun = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(previewRows.pending, (state) => {
      state.rowsPreview = null;
    });
    builder.addCase(previewRows.fulfilled, (state, action) => {
      state.rowsPreview = action.payload;
    });
    builder.addCase(postRows.fulfilled, (state, action) => {
      state.rowsPreview = null;
      state.runDismissRowIds = [];
      state.lastRun = action.payload;
    });
    builder.addCase(reconcileRow.fulfilled, (state, action) => {
      state.lastRun = settledRun([action.payload]);
    });
  },
});

export const importPostActions = {
  ...importPostSlice.actions,
  previewRows,
  postRows,
  reconcileRow,
};
export const importPostReducer = importPostSlice.reducer;
