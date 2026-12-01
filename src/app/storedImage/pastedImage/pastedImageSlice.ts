import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createStoredImage } from "@/app/storedImage/storedImageSlice";
import type { QueuedImage } from "@/app/storedImage/pastedImage/PastedImageTypes";

// The queue of pasted pictures waiting to be stored. Metadata only: the bytes are in
// pastedImageBytes.ts, outside the store. Nothing here is persisted, and leaving the page clears it.
type PastedImageState = {
  queuedImages: QueuedImage[];
  /** Pictures being decoded and shrunk right now. */
  encodingCount: number;
  /** Why the last paste or chosen file could not be queued, or null. */
  problem: string | null;
};

const initialState: PastedImageState = {
  queuedImages: [],
  encodingCount: 0,
  problem: null,
};

function findQueuedImage({ state, imageKey }: { state: PastedImageState; imageKey: string }): QueuedImage | undefined {
  return state.queuedImages.find((queuedImage) => queuedImage.imageKey === imageKey);
}

const pastedImageSlice = createSlice({
  name: "pastedImage",
  initialState,
  reducers: {
    encodingStarted(state) {
      state.encodingCount += 1;
      state.problem = null;
    },
    encodingFinished(state) {
      state.encodingCount = Math.max(0, state.encodingCount - 1);
    },
    problemReported(state, action: PayloadAction<string>) {
      state.problem = action.payload;
    },
    imageQueued(state, action: PayloadAction<QueuedImage>) {
      state.queuedImages.push(action.payload);
    },
    storeFailed(state, action: PayloadAction<{ imageKey: string; message: string }>) {
      const queuedImage = findQueuedImage({ state, imageKey: action.payload.imageKey });
      if (!queuedImage) return;
      queuedImage.status = "failed";
      queuedImage.failureMessage = action.payload.message;
    },
    imageDiscarded(state, action: PayloadAction<string>) {
      state.queuedImages = state.queuedImages.filter((queuedImage) => queuedImage.imageKey !== action.payload);
    },
    storedImagesCleared(state) {
      state.queuedImages = state.queuedImages.filter((queuedImage) => queuedImage.status !== "stored");
    },
    /** Reset on unmount, so a queue never outlives the page that showed it. */
    queueReset() {
      return initialState;
    },
  },
  extraReducers: (builder) => {
    // The queue follows the store thunk by the key it was dispatched with, so no component has to
    // look at the thunk's result.
    builder.addCase(createStoredImage.pending, (state, action) => {
      const queuedImage = findQueuedImage({ state, imageKey: action.meta.arg.params.imageKey });
      if (!queuedImage) return;
      queuedImage.status = "storing";
      queuedImage.failureMessage = null;
    });
    builder.addCase(createStoredImage.fulfilled, (state, action) => {
      const queuedImage = findQueuedImage({ state, imageKey: action.meta.arg.params.imageKey });
      if (!queuedImage) return;
      queuedImage.status = "stored";
    });
    builder.addCase(createStoredImage.rejected, (state, action) => {
      const queuedImage = findQueuedImage({ state, imageKey: action.meta.arg.params.imageKey });
      if (!queuedImage) return;
      queuedImage.status = "failed";
      queuedImage.failureMessage = action.payload ?? action.error.message ?? "The picture could not be saved.";
    });
  },
});

export const pastedImageActions = pastedImageSlice.actions;

export default pastedImageSlice.reducer;
