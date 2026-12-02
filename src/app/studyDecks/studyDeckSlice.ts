import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import type { DeletionAssessment } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { StudyDeckContract } from "@/app/studyDecks/api/StudyDeckContract";
import type { StudyDeckDoc } from "@/app/studyDecks/StudyDeckTypes";

/**
 * A delete the user has started and not yet confirmed. `assessment` is null while the server is
 * still working out what the delete would do. Held here, not in the component, so the dialog never
 * has to read a thunk's result.
 */
type RemovalReview = {
  deckKey: string;
  assessment: DeletionAssessment | null;
};

type StudyDeckState = {
  docs: StudyDeckDoc[];
  removalReview: RemovalReview | null;
};

const initialState: StudyDeckState = {
  docs: [],
  removalReview: null,
};

const API_PATH = "/studyDecks/api";

export const getAllStudyDecks = createStandardThunk<StudyDeckContract, "getAll">({
  typePrefix: "studyDeck/getAll",
  apiPath: API_PATH,
  opName: "getAll",
});

export const saveStudyDeck = createStandardThunk<StudyDeckContract, "save">({
  typePrefix: "studyDeck/save",
  apiPath: API_PATH,
  opName: "save",
});

export const assessRemoveStudyDeck = createStandardThunk<StudyDeckContract, "assessRemove">({
  typePrefix: "studyDeck/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeStudyDeck = createStandardThunk<StudyDeckContract, "remove">({
  typePrefix: "studyDeck/remove",
  apiPath: API_PATH,
  opName: "remove",
});

const studyDeckSlice = createSlice({
  name: "studyDeck",
  initialState,
  reducers: {
    removalStarted(state, action: PayloadAction<string>) {
      state.removalReview = { deckKey: action.payload, assessment: null };
    },
    removalCancelled(state) {
      state.removalReview = null;
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getAllStudyDecks.fulfilled, (state, action) => {
      state.docs = action.payload;
    });
    builder.addCase(saveStudyDeck.fulfilled, (state, action) => {
      const saved = action.payload;
      const index = state.docs.findIndex((doc) => doc.deckKey === saved.deckKey);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
    });
    builder.addCase(assessRemoveStudyDeck.fulfilled, (state, action) => {
      // Ignored if the user has already cancelled, or started on another deck.
      if (state.removalReview?.deckKey !== action.meta.arg.params.deckKey) return;
      state.removalReview.assessment = action.payload;
    });
    builder.addCase(assessRemoveStudyDeck.rejected, (state, action) => {
      // The thunk has already told the user why (a toast), so there is nothing to confirm.
      if (state.removalReview?.deckKey === action.meta.arg.params.deckKey) state.removalReview = null;
    });
    builder.addCase(removeStudyDeck.fulfilled, (state, action) => {
      const removedKeys = new Set(
        action.payload.removed.filter((removal) => removal.entity === "studyDeck").flatMap((removal) => removal.keys),
      );
      state.docs = state.docs.filter((doc) => !removedKeys.has(doc.deckKey));
      state.removalReview = null;
    });
    builder.addCase(removeStudyDeck.rejected, (state) => {
      // Refused, for example because something started blocking the delete after the warning. The thunk has toasted why.
      state.removalReview = null;
    });
  },
});

export const studyDeckActions = {
  ...studyDeckSlice.actions,
  getAllStudyDecks,
  saveStudyDeck,
  assessRemoveStudyDeck,
  removeStudyDeck,
};

export default studyDeckSlice.reducer;
