import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import type { AppState } from "@/store";
import { optimisticPositions } from "@/lib/primatives/typeUtils/reorderKeys";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { DeletionAssessment } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { StudyCardContract } from "@/app/studyDecks/studySections/studyCards/api/StudyCardContract";
import type { SectionCardCount, StudyCardDoc } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";
import { hasOpenComplaint } from "@/app/studyDecks/studySections/studyCards/studyCardLogic";

/**
 * A delete the user has started and not yet confirmed. `assessment` is null while the server is
 * still working out what the delete would do. Held here, not in the component, so the dialog never
 * has to read a thunk's result.
 */
type RemovalReview = {
  cardKey: string;
  assessment: DeletionAssessment | null;
};

type StudyCardState = {
  docs: StudyCardDoc[];
  /** Decks whose cards have all been loaded, so a repeat load of them is skipped. */
  loadedDeckKeys: string[];
  /**
   * A snapshot of how many cards each section held when it was loaded. It is not adjusted when a
   * card is saved or deleted (it may go stale, by decision), only when a deck or section is removed.
   */
  sectionCardCounts: SectionCardCount[];
  /**
   * The cards that had an open learner complaint when last loaded, for the notifications tray. Kept
   * apart from `docs`, whose meaning is "every card of the decks in `loadedDeckKeys`": mixing a few
   * cards from unloaded decks into it would break that. A card leaves this list when its last open
   * complaint is resolved or the card is deleted.
   */
  complaintCards: StudyCardDoc[];
  removalReview: RemovalReview | null;
};

const initialState: StudyCardState = {
  docs: [],
  loadedDeckKeys: [],
  sectionCardCounts: [],
  complaintCards: [],
  removalReview: null,
};

const API_PATH = "/studyDecks/studySections/studyCards/api";

export const getStudyCardsByDeck = createStandardThunk<StudyCardContract, "getByDeck">({
  typePrefix: "studyCard/getByDeck",
  apiPath: API_PATH,
  opName: "getByDeck",
  // Filters out decks that are already loaded before the params are hashed, so a screen that asks
  // for the same deck twice makes one request.
  transformParams: (params, getState) => {
    const loaded = new Set((getState() as AppState).studyCard.loadedDeckKeys);
    return { deckKeys: params.deckKeys.filter((deckKey) => !loaded.has(deckKey)) };
  },
  customCondition: (arg) => {
    const params = arg.__transformedParams ?? arg.params;
    // The server refuses an empty list, and there is nothing to fetch.
    return params.deckKeys.length !== 0;
  },
});

// No `transformParams`: it takes no params, and the screen's `staleTime` is what stops a repeat.
export const getStudyCardCounts = createStandardThunk<StudyCardContract, "getCounts">({
  typePrefix: "studyCard/getCounts",
  apiPath: API_PATH,
  opName: "getCounts",
});

export const saveStudyCard = createStandardThunk<StudyCardContract, "save">({
  typePrefix: "studyCard/save",
  apiPath: API_PATH,
  opName: "save",
});

export const reorderStudyCards = createStandardThunk<StudyCardContract, "reorder">({
  typePrefix: "studyCard/reorder",
  apiPath: API_PATH,
  opName: "reorder",
});

// No `transformParams`: it takes no params, and the loader's `staleTime` is what stops a repeat.
export const getStudyCardComplaints = createStandardThunk<StudyCardContract, "getComplaints">({
  typePrefix: "studyCard/getComplaints",
  apiPath: API_PATH,
  opName: "getComplaints",
});

export const resolveStudyCardComplaint = createStandardThunk<StudyCardContract, "resolveComplaint">({
  typePrefix: "studyCard/resolveComplaint",
  apiPath: API_PATH,
  opName: "resolveComplaint",
});

export const assessRemoveStudyCard = createStandardThunk<StudyCardContract, "assessRemove">({
  typePrefix: "studyCard/assessRemove",
  apiPath: API_PATH,
  opName: "assessRemove",
});

export const removeStudyCard = createStandardThunk<StudyCardContract, "remove">({
  typePrefix: "studyCard/remove",
  apiPath: API_PATH,
  opName: "remove",
});

const studyCardSlice = createSlice({
  name: "studyCard",
  initialState,
  reducers: {
    removalStarted(state, action: PayloadAction<string>) {
      state.removalReview = { cardKey: action.payload, assessment: null };
    },
    removalCancelled(state) {
      state.removalReview = null;
    },
    /**
     * Forgets that a deck's cards were loaded, so the next load asks the server again instead of
     * being filtered out. A refused reorder means the list on screen is out of date.
     */
    deckMarkedStale(state, action: PayloadAction<string>) {
      state.loadedDeckKeys = state.loadedDeckKeys.filter((deckKey) => deckKey !== action.payload);
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getStudyCardsByDeck.fulfilled, (state, action) => {
      // The decks this request was for, after the already-loaded ones were filtered out.
      const requestedDeckKeys = new Set((action.meta.arg.__transformedParams ?? action.meta.arg.params).deckKeys);
      state.docs = [...state.docs.filter((doc) => !requestedDeckKeys.has(doc.deckKey)), ...action.payload];
      state.loadedDeckKeys = [...new Set([...state.loadedDeckKeys, ...requestedDeckKeys])];
    });
    builder.addCase(getStudyCardCounts.fulfilled, (state, action) => {
      state.sectionCardCounts = action.payload;
    });
    builder.addCase(saveStudyCard.fulfilled, (state, action) => {
      // A save can also delete the card's old picture. That reaches the picture slice through the
      // deletion matcher below and in `storedImageSlice`, because the result has a `removed` list.
      const saved = action.payload.card;
      const index = state.docs.findIndex((doc) => doc.cardKey === saved.cardKey);
      if (index >= 0) {
        state.docs[index] = saved;
      } else {
        state.docs.push(saved);
      }
      // The tray shows the card beside the complaint, so an edit made from it must show there too.
      const complaintIndex = state.complaintCards.findIndex((card) => card.cardKey === saved.cardKey);
      if (complaintIndex >= 0) state.complaintCards[complaintIndex] = saved;
    });
    builder.addCase(getStudyCardComplaints.fulfilled, (state, action) => {
      state.complaintCards = action.payload;
    });
    builder.addCase(resolveStudyCardComplaint.fulfilled, (state, action) => {
      const resolved = action.payload;
      // Also keep the card list current, if that deck is loaded: the complaint now carries who resolved it.
      const docIndex = state.docs.findIndex((doc) => doc.cardKey === resolved.cardKey);
      if (docIndex >= 0) state.docs[docIndex] = resolved;
      state.complaintCards = hasOpenComplaint(resolved)
        ? state.complaintCards.map((card) => (card.cardKey === resolved.cardKey ? resolved : card))
        : state.complaintCards.filter((card) => card.cardKey !== resolved.cardKey);
    });
    // Optimistic: the order shows the moment a reorder is sent, so a drop does not snap back while
    // the server works. Only when the request holds exactly this section's cards, as the server
    // requires; otherwise nothing changes and the server refuses it. Success replaces the section's
    // cards with the server's copy (below), a refusal reloads them (see `useStudyCards`).
    builder.addCase(reorderStudyCards.pending, (state, action) => {
      const { sectionKey, cardKeys } = action.meta.arg.params;
      const positions = optimisticPositions({
        storedKeys: state.docs.filter((doc) => doc.sectionKey === sectionKey).map((doc) => doc.cardKey),
        requestedKeys: cardKeys,
      });
      if (positions === null) return;
      for (const doc of state.docs) {
        const position = positions.get(doc.cardKey);
        if (doc.sectionKey === sectionKey && position !== undefined) doc.sortOrder = position;
      }
    });
    builder.addCase(reorderStudyCards.fulfilled, (state, action) => {
      // The server returns every card of the section, so the section's old ones are replaced whole.
      const { sectionKey } = action.meta.arg.params;
      state.docs = [...state.docs.filter((doc) => doc.sectionKey !== sectionKey), ...action.payload];
    });
    builder.addCase(assessRemoveStudyCard.fulfilled, (state, action) => {
      // Ignored if the user has already cancelled, or started on another card.
      if (state.removalReview?.cardKey !== action.meta.arg.params.cardKey) return;
      state.removalReview.assessment = action.payload;
    });
    builder.addCase(assessRemoveStudyCard.rejected, (state, action) => {
      // The thunk has already told the user why (a toast), so there is nothing to confirm.
      if (state.removalReview?.cardKey === action.meta.arg.params.cardKey) state.removalReview = null;
    });
    builder.addCase(removeStudyCard.fulfilled, (state) => {
      // The card itself leaves `docs` through the matcher below, like one removed with its deck.
      state.removalReview = null;
    });
    builder.addCase(removeStudyCard.rejected, (state) => {
      // Refused, or failed part way. The thunk has toasted why.
      state.removalReview = null;
    });
    // A deck delete takes its cards with it, and the result lists them under this entity. Matching
    // any delete result keeps this module from importing the deck's thunks.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedCardKeys = removedKeysFor({ result: action.payload, entity: "studyCard" });
      if (removedCardKeys.size > 0) {
        state.docs = state.docs.filter((doc) => !removedCardKeys.has(doc.cardKey));
        state.complaintCards = state.complaintCards.filter((card) => !removedCardKeys.has(card.cardKey));
      }

      // A removed deck has no cards left to load, and its key may never be used again.
      const removedDeckKeys = removedKeysFor({ result: action.payload, entity: "studyDeck" });
      if (removedDeckKeys.size > 0) {
        state.loadedDeckKeys = state.loadedDeckKeys.filter((deckKey) => !removedDeckKeys.has(deckKey));
      }

      // The one place the count snapshot is adjusted: a list must not show a number for a section
      // or deck that is gone. Edits to a surviving section are left stale on purpose.
      const removedSectionKeys = removedKeysFor({ result: action.payload, entity: "studySection" });
      if (removedSectionKeys.size > 0 || removedDeckKeys.size > 0) {
        state.sectionCardCounts = state.sectionCardCounts.filter(
          (sectionCount) => !removedSectionKeys.has(sectionCount.sectionKey) && !removedDeckKeys.has(sectionCount.deckKey),
        );
      }
    });
  },
});

export const studyCardActions = {
  ...studyCardSlice.actions,
  getStudyCardsByDeck,
  getStudyCardCounts,
  saveStudyCard,
  reorderStudyCards,
  getStudyCardComplaints,
  resolveStudyCardComplaint,
  assessRemoveStudyCard,
  removeStudyCard,
};

export default studyCardSlice.reducer;
