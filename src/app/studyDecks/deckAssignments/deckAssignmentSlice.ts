import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { DeletionAssessment } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { DeckAssignmentContract } from "@/app/studyDecks/deckAssignments/api/DeckAssignmentContract";
import type { DeckAssignmentDoc } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

/**
 * A delete the user has started and not yet confirmed: an unassign, or the old assignment a new one
 * would replace. `assessment` is null while the server is still working out what it would delete
 * (the reviews that go with it). Held here, not in the component, so the dialog never has to read a
 * thunk's result.
 */
type RemovalReview = {
  assignmentKey: string;
  assessment: DeletionAssessment | null;
};

type DeckAssignmentState = {
  docs: DeckAssignmentDoc[];
  removalReview: RemovalReview | null;
};

const initialState: DeckAssignmentState = {
  docs: [],
  removalReview: null,
};

const API_PATH = "/studyDecks/deckAssignments/api";

export const getAllDeckAssignments = createStandardThunk<DeckAssignmentContract, "getAll">({
  typePrefix: "deckAssignment/getAll",
  apiPath: API_PATH,
  opName: "getAll",
});

export const saveDeckAssignment = createStandardThunk<DeckAssignmentContract, "save">({
  typePrefix: "deckAssignment/save",
  apiPath: API_PATH,
  opName: "save",
});

export const assessRemoveDeckAssignment = createStandardThunk<DeckAssignmentContract, "assessRemove">({
  typePrefix: "deckAssignment/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeDeckAssignment = createStandardThunk<DeckAssignmentContract, "remove">({
  typePrefix: "deckAssignment/remove",
  apiPath: API_PATH,
  opName: "remove",
});

const deckAssignmentSlice = createSlice({
  name: "deckAssignment",
  initialState,
  reducers: {
    removalStarted(state, action: PayloadAction<string>) {
      state.removalReview = { assignmentKey: action.payload, assessment: null };
    },
    removalCancelled(state) {
      state.removalReview = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getAllDeckAssignments.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(saveDeckAssignment.fulfilled, (state, action) => {
      const saved = action.payload.assignment;
      const index = state.docs.findIndex((doc) => doc.assignmentKey === saved.assignmentKey);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
    });
    builder.addCase(assessRemoveDeckAssignment.fulfilled, (state, action) => {
      // Ignored if the user has already cancelled, or started on another assignment.
      if (state.removalReview?.assignmentKey !== action.meta.arg.params.assignmentKey) return;
      state.removalReview.assessment = action.payload;
    });
    builder.addCase(assessRemoveDeckAssignment.rejected, (state, action) => {
      // The thunk has already told the user why (a toast), so there is nothing to confirm.
      if (state.removalReview?.assignmentKey === action.meta.arg.params.assignmentKey) state.removalReview = null;
    });
    builder.addCase(removeDeckAssignment.rejected, (state) => {
      // Refused, or failed part way. The thunk has toasted why.
      state.removalReview = null;
    });
    // Any delete that removes assignments lands here: an unassign, a replacement made by a save,
    // or a deck delete that takes its assignments with it. Matching the result keeps this module
    // from importing the deck's thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedKeys = removedKeysFor({ result: action.payload, entity: "deckAssignment" });
      if (removedKeys.size > 0) {
        state.docs = state.docs.filter((doc) => !removedKeys.has(doc.assignmentKey));
        // The delete is done, so the warning for it is too (this also covers a replacement made by a save).
        if (state.removalReview && removedKeys.has(state.removalReview.assignmentKey)) state.removalReview = null;
      }
    });
  },
});

export const deckAssignmentActions = {
  ...deckAssignmentSlice.actions,
  getAllDeckAssignments,
  saveDeckAssignment,
  assessRemoveDeckAssignment,
  removeDeckAssignment,
};

export default deckAssignmentSlice.reducer;
