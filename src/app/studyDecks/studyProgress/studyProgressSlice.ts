import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { StudyProgressContract } from "@/app/studyDecks/studyProgress/api/StudyProgressContract";
import type { DeckProgressReport } from "@/app/studyDecks/studyProgress/StudyProgressTypes";

type StudyProgressState = {
  /** The last report loaded for each deck. A deck not loaded is absent: read it with `?.`. */
  reportByDeckKey: Record<string, DeckProgressReport>;
};

const initialState: StudyProgressState = {
  reportByDeckKey: {},
};

const API_PATH = "/studyDecks/studyProgress/api";

export const getDeckProgress = createStandardThunk<StudyProgressContract, "getDeckProgress">({
  typePrefix: "studyProgress/getDeckProgress",
  apiPath: API_PATH,
  opName: "getDeckProgress",
});

const studyProgressSlice = createSlice({
  name: "studyProgress",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getDeckProgress.fulfilled, (state, action) => {
      state.reportByDeckKey[action.payload.deckKey] = action.payload;
    });
    // A report is a snapshot, so a delete made on another screen must not leave it showing someone
    // who is no longer assigned, or a deck that is gone. Matching the result keeps this module from
    // importing the other modules' thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedAssignmentKeys = removedKeysFor({ result: action.payload, entity: "deckAssignment" });
      if (removedAssignmentKeys.size > 0) {
        for (const report of Object.values(state.reportByDeckKey)) {
          report.rows = report.rows.filter((row) => !removedAssignmentKeys.has(row.assignmentKey));
        }
      }
      for (const deckKey of removedKeysFor({ result: action.payload, entity: "studyDeck" })) {
        delete state.reportByDeckKey[deckKey];
      }
    });
  },
});

export const studyProgressActions = {
  getDeckProgress,
};

export default studyProgressSlice.reducer;
