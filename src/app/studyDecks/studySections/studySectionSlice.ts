import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import type { AppState } from "@/store";
import { optimisticPositions } from "@/lib/primatives/typeUtils/reorderKeys";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { DeletionAssessment } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { StudySectionContract } from "@/app/studyDecks/studySections/api/StudySectionContract";
import type { StudySectionDoc } from "@/app/studyDecks/studySections/StudySectionTypes";

/**
 * A delete the user has started and not yet confirmed. `assessment` is null while the server is
 * still working out what the delete would do. Held here, not in the component, so the dialog never
 * has to read a thunk's result.
 */
type RemovalReview = {
  sectionKey: string;
  assessment: DeletionAssessment | null;
};

type StudySectionState = {
  docs: StudySectionDoc[];
  /** Decks whose sections have all been loaded, so a repeat load of them is skipped. */
  loadedDeckKeys: string[];
  removalReview: RemovalReview | null;
};

const initialState: StudySectionState = {
  docs: [],
  loadedDeckKeys: [],
  removalReview: null,
};

const API_PATH = "/studyDecks/studySections/api";

export const getStudySectionsByDeck = createStandardThunk<StudySectionContract, "getByDeck">({
  typePrefix: "studySection/getByDeck",
  apiPath: API_PATH,
  opName: "getByDeck",
  // Filters out decks that are already loaded before the params are hashed, so a screen that asks
  // for the same deck twice makes one request.
  transformParams: (params, getState) => {
    const loaded = new Set((getState() as AppState).studySection.loadedDeckKeys);
    return { deckKeys: params.deckKeys.filter((deckKey) => !loaded.has(deckKey)) };
  },
  customCondition: (arg) => {
    const params = arg.__transformedParams ?? arg.params;
    // The server refuses an empty list, and there is nothing to fetch.
    return params.deckKeys.length !== 0;
  },
});

export const saveStudySection = createStandardThunk<StudySectionContract, "save">({
  typePrefix: "studySection/save",
  apiPath: API_PATH,
  opName: "save",
});

export const reorderStudySections = createStandardThunk<StudySectionContract, "reorder">({
  typePrefix: "studySection/reorder",
  apiPath: API_PATH,
  opName: "reorder",
});

export const assessRemoveStudySection = createStandardThunk<StudySectionContract, "assessRemove">({
  typePrefix: "studySection/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeStudySection = createStandardThunk<StudySectionContract, "remove">({
  typePrefix: "studySection/remove",
  apiPath: API_PATH,
  opName: "remove",
});

const studySectionSlice = createSlice({
  name: "studySection",
  initialState,
  reducers: {
    removalStarted(state, action: PayloadAction<string>) {
      state.removalReview = { sectionKey: action.payload, assessment: null };
    },
    removalCancelled(state) {
      state.removalReview = null;
    },
    /**
     * Forgets that a deck's sections were loaded, so the next load asks the server again instead of
     * being filtered out. A refused reorder means the list on screen is out of date.
     */
    deckMarkedStale(state, action: PayloadAction<string>) {
      state.loadedDeckKeys = state.loadedDeckKeys.filter((deckKey) => deckKey !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getStudySectionsByDeck.fulfilled, (state, action) => {
      // The decks this request was for, after the already-loaded ones were filtered out.
      const requestedDeckKeys = new Set((action.meta.arg.__transformedParams ?? action.meta.arg.params).deckKeys);
      state.docs = [...state.docs.filter((doc) => !requestedDeckKeys.has(doc.deckKey)), ...action.payload];
      state.loadedDeckKeys = [...new Set([...state.loadedDeckKeys, ...requestedDeckKeys])];
    });
    builder.addCase(saveStudySection.fulfilled, (state, action) => {
      const saved = action.payload;
      const index = state.docs.findIndex((doc) => doc.sectionKey === saved.sectionKey);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
    });
    // Optimistic: the order shows the moment a reorder is sent, so a drop does not snap back while
    // the server works. Only when the request holds exactly this deck's sections, as the server
    // requires; otherwise nothing changes and the server refuses it. Success replaces the deck's
    // sections with the server's copy (below), a refusal reloads them (see `useStudySections`).
    builder.addCase(reorderStudySections.pending, (state, action) => {
      const { deckKey, sectionKeys } = action.meta.arg.params;
      const positions = optimisticPositions({
        storedKeys: state.docs.filter((doc) => doc.deckKey === deckKey).map((doc) => doc.sectionKey),
        requestedKeys: sectionKeys,
      });
      if (positions === null) return;
      for (const doc of state.docs) {
        const position = positions.get(doc.sectionKey);
        if (doc.deckKey === deckKey && position !== undefined) doc.sortOrder = position;
      }
    });
    builder.addCase(reorderStudySections.fulfilled, (state, action) => {
      // The server returns every section of the deck, so the deck's old ones are replaced whole.
      const { deckKey } = action.meta.arg.params;
      state.docs = [...state.docs.filter((doc) => doc.deckKey !== deckKey), ...action.payload];
    });
    builder.addCase(assessRemoveStudySection.fulfilled, (state, action) => {
      // Ignored if the user has already cancelled, or started on another section.
      if (state.removalReview?.sectionKey !== action.meta.arg.params.sectionKey) return;
      state.removalReview.assessment = action.payload;
    });
    builder.addCase(assessRemoveStudySection.rejected, (state, action) => {
      // The thunk has already told the user why (a toast), so there is nothing to confirm.
      if (state.removalReview?.sectionKey === action.meta.arg.params.sectionKey) state.removalReview = null;
    });
    builder.addCase(removeStudySection.fulfilled, (state) => {
      // The section itself leaves `docs` through the matcher below, like one removed with its deck.
      state.removalReview = null;
    });
    builder.addCase(removeStudySection.rejected, (state) => {
      // Refused, or failed part way. The thunk has toasted why.
      state.removalReview = null;
    });
    // A deck delete takes its sections with it, and the result lists them under this entity.
    // Matching any delete result keeps this module from importing the deck's thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedSectionKeys = removedKeysFor({ result: action.payload, entity: "studySection" });
      if (removedSectionKeys.size > 0) {
        state.docs = state.docs.filter((doc) => !removedSectionKeys.has(doc.sectionKey));
      }

      // A removed deck has no sections left to load, and its key may never be used again.
      const removedDeckKeys = removedKeysFor({ result: action.payload, entity: "studyDeck" });
      if (removedDeckKeys.size > 0) {
        state.loadedDeckKeys = state.loadedDeckKeys.filter((deckKey) => !removedDeckKeys.has(deckKey));
      }
    });
  },
});

export const studySectionActions = {
  ...studySectionSlice.actions,
  getStudySectionsByDeck,
  saveStudySection,
  reorderStudySections,
  assessRemoveStudySection,
  removeStudySection,
};

export default studySectionSlice.reducer;