import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { DeckAssignmentContract } from "@/app/studyDecks/deckAssignments/api/DeckAssignmentContract";
import type {
  AssignmentReplacement,
  DeckAssignmentDoc,
  DeckAssignmentRemovalReview,
  DeckAssignmentSaveNotice,
} from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

type DeckAssignmentState = {
  docs: DeckAssignmentDoc[];
  removalReview: DeckAssignmentRemovalReview | null;
  /** What the last save changed beyond the assignment itself, or null. Cleared when the manager dismisses it. */
  saveNotice: DeckAssignmentSaveNotice | null;
};

const initialState: DeckAssignmentState = {
  docs: [],
  removalReview: null,
  saveNotice: null,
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
    /** Starts an unassign (`replacement` null) or the first half of a "start fresh". */
    removalStarted(
      state,
      action: PayloadAction<{ assignmentKey: string; replacement: AssignmentReplacement | null }>,
    ) {
      state.removalReview = { ...action.payload, assessment: null };
    },
    removalCancelled(state) {
      state.removalReview = null;
    },
    saveNoticeDismissed(state) {
      state.saveNotice = null;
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
      // Say so when access was handed out, since the manager did not ask for it by name.
      state.saveNotice =
        action.payload.grantedCapabilities.length > 0
          ? { userName: saved.userName, grantedCapabilities: action.payload.grantedCapabilities }
          : null;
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
    builder.addCase(saveDeckAssignment.rejected, (state) => {
      // A replacement that could not be saved (for example the manager cannot grant study access).
      // The thunk has toasted why, and the warning for it is over.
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
