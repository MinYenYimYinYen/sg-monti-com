import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import type { DeletionAssessment } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { StoredPdfContract } from "@/app/storedPDF/api/StoredPdfContract";
import type { StoredPdfDoc, StoredPdfUploadRun } from "@/app/storedPDF/StoredPdfTypes";

/**
 * A delete the user has started and not yet confirmed. `assessment` is null while the server is
 * still working out what the delete would do. Held here, not in the component, so the dialog never
 * has to read a thunk's result.
 */
type RemovalReview = {
  pdfKey: string;
  assessment: DeletionAssessment | null;
};

// Metadata and upload progress only: the bytes are never in the store.
type StoredPdfState = {
  docs: StoredPdfDoc[];
  removalReview: RemovalReview | null;
  uploadRun: StoredPdfUploadRun;
};

const idleUploadRun: StoredPdfUploadRun = {
  status: "idle",
  fileName: "",
  pdfKey: null,
  pageCount: 0,
  pagesStored: 0,
  message: null,
};

const initialState: StoredPdfState = {
  docs: [],
  removalReview: null,
  uploadRun: idleUploadRun,
};

const API_PATH = "/storedPDF/api";

export const getAllStoredPdfs = createStandardThunk<StoredPdfContract, "getAll">({
  typePrefix: "storedPdf/getAll",
  apiPath: API_PATH,
  opName: "getAll",
});

export const assessRemoveStoredPdf = createStandardThunk<StoredPdfContract, "assessRemove">({
  typePrefix: "storedPdf/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeStoredPdf = createStandardThunk<StoredPdfContract, "remove">({
  typePrefix: "storedPdf/remove",
  apiPath: API_PATH,
  opName: "remove",
});

const storedPdfSlice = createSlice({
  name: "storedPdf",
  initialState,
  reducers: {
    removalStarted(state, action: PayloadAction<string>) {
      state.removalReview = { pdfKey: action.payload, assessment: null };
    },
    removalCancelled(state) {
      state.removalReview = null;
    },
    /** The upload loop saved or completed a PDF, so the list shows it without another load. */
    docSaved(state, action: PayloadAction<StoredPdfDoc>) {
      const saved = action.payload;
      const index = state.docs.findIndex((doc) => doc.pdfKey === saved.pdfKey);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
    },
    uploadStarted(state, action: PayloadAction<{ fileName: string }>) {
      state.uploadRun = { ...idleUploadRun, status: "preparing", fileName: action.payload.fileName };
    },
    uploadPlanned(state, action: PayloadAction<{ pdfKey: string; pageCount: number; pagesStored: number }>) {
      state.uploadRun.status = "uploading";
      state.uploadRun.pdfKey = action.payload.pdfKey;
      state.uploadRun.pageCount = action.payload.pageCount;
      state.uploadRun.pagesStored = action.payload.pagesStored;
    },
    pagesStored(state, action: PayloadAction<number>) {
      state.uploadRun.pagesStored += action.payload;
    },
    uploadStopRequested(state) {
      if (state.uploadRun.status === "uploading") state.uploadRun.status = "stopping";
    },
    uploadEnded(state, action: PayloadAction<{ status: "finished" | "stopped" | "failed"; message: string }>) {
      state.uploadRun.status = action.payload.status;
      state.uploadRun.message = action.payload.message;
    },
    uploadDismissed(state) {
      state.uploadRun = idleUploadRun;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getAllStoredPdfs.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(assessRemoveStoredPdf.fulfilled, (state, action) => {
      // Ignored if the user has already cancelled, or started on another PDF.
      if (state.removalReview?.pdfKey !== action.meta.arg.params.pdfKey) return;
      state.removalReview.assessment = action.payload;
    });
    builder.addCase(assessRemoveStoredPdf.rejected, (state, action) => {
      // The thunk has already told the user why (a toast), so there is nothing to confirm.
      if (state.removalReview?.pdfKey === action.meta.arg.params.pdfKey) state.removalReview = null;
    });
    builder.addCase(removeStoredPdf.fulfilled, (state, action) => {
      const removedKeys = new Set(
        action.payload.removed.filter((removal) => removal.entity === "storedPdf").flatMap((removal) => removal.keys),
      );
      state.docs = state.docs.filter((doc) => !removedKeys.has(doc.pdfKey));
      state.removalReview = null;
    });
    builder.addCase(removeStoredPdf.rejected, (state) => {
      // Refused. The thunk has toasted why.
      state.removalReview = null;
    });
  },
});

export const storedPdfActions = {
  ...storedPdfSlice.actions,
  getAllStoredPdfs,
  assessRemoveStoredPdf,
  removeStoredPdf,
};

export default storedPdfSlice.reducer;
