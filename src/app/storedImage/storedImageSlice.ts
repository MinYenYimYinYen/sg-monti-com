import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { DeletionAssessment } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { StoredImageContract } from "@/app/storedImage/api/StoredImageContract";
import type { StoredImageDoc } from "@/app/storedImage/StoredImageTypes";

/**
 * A delete the user has started and not yet confirmed. `assessment` is null while the server is
 * still working out what the delete would do. Held here, not in the component, so the dialog never
 * has to read a thunk's result.
 */
type RemovalReview = {
  imageKey: string;
  assessment: DeletionAssessment | null;
};

// Metadata only: the bytes are never in the store.
type StoredImageState = {
  docs: StoredImageDoc[];
  removalReview: RemovalReview | null;
};

const initialState: StoredImageState = {
  docs: [],
  removalReview: null,
};

const API_PATH = "/storedImage/api";

export const getAllStoredImages = createStandardThunk<StoredImageContract, "getAll">({
  typePrefix: "storedImage/getAll",
  apiPath: API_PATH,
  opName: "getAll",
});

export const createStoredImage = createStandardThunk<StoredImageContract, "create">({
  typePrefix: "storedImage/create",
  apiPath: API_PATH,
  opName: "create",
});

export const assessRemoveStoredImage = createStandardThunk<StoredImageContract, "assessRemove">({
  typePrefix: "storedImage/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeStoredImage = createStandardThunk<StoredImageContract, "remove">({
  typePrefix: "storedImage/remove",
  apiPath: API_PATH,
  opName: "remove",
});

function upsertDoc({ state, saved }: { state: StoredImageState; saved: StoredImageDoc }): void {
  const index = state.docs.findIndex((doc) => doc.imageKey === saved.imageKey);
  if (index >= 0) {
    state.docs[index] = saved;
  } else {
    state.docs.push(saved);
  }
}

const storedImageSlice = createSlice({
  name: "storedImage",
  initialState,
  reducers: {
    /**
     * A picture the server stored on the client's behalf (the card helper copies a Commons photo into the
     * store from its own route). Without it the client knows nothing of the picture, and a card that uses it
     * shows nothing until the list is next loaded. The same upsert as a `create` that succeeded.
     */
    imageStored(state, action: PayloadAction<StoredImageDoc>) {
      upsertDoc({ state, saved: action.payload });
    },
    removalStarted(state, action: PayloadAction<string>) {
      state.removalReview = { imageKey: action.payload, assessment: null };
    },
    removalCancelled(state) {
      state.removalReview = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getAllStoredImages.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(createStoredImage.fulfilled, (state, action) => {
      upsertDoc({ state, saved: action.payload });
    });
    builder.addCase(assessRemoveStoredImage.fulfilled, (state, action) => {
      // Ignored if the user has already cancelled, or started on another picture.
      if (state.removalReview?.imageKey !== action.meta.arg.params.imageKey) return;
      state.removalReview.assessment = action.payload;
    });
    builder.addCase(assessRemoveStoredImage.rejected, (state, action) => {
      // The thunk has already told the user why (a toast), so there is nothing to confirm.
      if (state.removalReview?.imageKey === action.meta.arg.params.imageKey) state.removalReview = null;
    });
    builder.addCase(removeStoredImage.fulfilled, (state) => {
      // The picture itself leaves `docs` through the matcher below, like one swept by a card delete.
      state.removalReview = null;
    });
    builder.addCase(removeStoredImage.rejected, (state) => {
      // Refused, for example because a card started using the picture after the warning. The thunk has toasted why.
      state.removalReview = null;
    });
    // Deleting a card can sweep the pictures nothing else uses. Matching any delete result keeps
    // this module independent of the cards: it never imports their thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedKeys = removedKeysFor({ result: action.payload, entity: "storedImage" });
      if (removedKeys.size === 0) return;
      state.docs = state.docs.filter((doc) => !removedKeys.has(doc.imageKey));
    });
  },
});

export const storedImageActions = {
  ...storedImageSlice.actions,
  getAllStoredImages,
  createStoredImage,
  assessRemoveStoredImage,
  removeStoredImage,
};

export default storedImageSlice.reducer;
