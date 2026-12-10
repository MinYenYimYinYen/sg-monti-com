import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { StudySessionContract } from "@/app/studyDecks/studySession/api/StudySessionContract";
import type {
  MyCard,
  MyDeckAssignment,
  MyDeckProgress,
  MyReview,
  StudyMoreState,
  StudyMoreUpdate,
} from "@/app/studyDecks/studySession/StudySessionTypes";
import { advanceQueueClock } from "@/app/studyDecks/studySession/studyQueueLogic";
import { mergeStudyMore } from "@/app/studyDecks/studySession/studyMoreLogic";

type StudySessionState = {
  myAssignments: MyDeckAssignment[];
  /**
   * What the deck list reads: the card keys and answers of every assignment, from one light load.
   * Kept apart from the per-deck data below, which the study screen loads in full and in its own time.
   */
  myDeckProgress: MyDeckProgress[];
  /** The caller's answers, oldest first, by assignment. An assignment not loaded is absent: read it with `?? []`. */
  myReviewsByAssignmentKey: Record<string, MyReview[]>;
  /** The cards of each loaded assignment's deck, in the order a learner meets them. Absent when not loaded: read it with `?? []`. */
  myDeckCardsByAssignmentKey: Record<string, MyCard[]>;
  /**
   * What "Study more" has added to each assignment, for this session only: it is never stored, so a
   * reload shows today's limits as reached again. An assignment never pressed is absent.
   */
  studyMoreByAssignmentKey: Record<string, StudyMoreState>;
  /**
   * The one frozen clock the queue is decided at: an ISO instant, or null before a deck has loaded.
   * It is "when the queue was last decided", not live time, so a card does not change under the
   * learner's eyes. It moves only through the three clock reducers below, from a decision point (the
   * deck finishing loading, an answer, the tab coming back, a card's wake-up time). It is never set
   * on render and never from the initial state, because both would make it follow whenever React
   * happened to render.
   */
  queueAsOf: string | null;
};

const initialState: StudySessionState = {
  myAssignments: [],
  myDeckProgress: [],
  myReviewsByAssignmentKey: {},
  myDeckCardsByAssignmentKey: {},
  studyMoreByAssignmentKey: {},
  queueAsOf: null,
};

const API_PATH = "/studyDecks/studySession/api";

export const getMyDeckCards = createStandardThunk<StudySessionContract, "getMyDeckCards">({
  typePrefix: "studySession/getMyDeckCards",
  apiPath: API_PATH,
  opName: "getMyDeckCards",
});

export const getMyAssignments = createStandardThunk<StudySessionContract, "getMyAssignments">({
  typePrefix: "studySession/getMyAssignments",
  apiPath: API_PATH,
  opName: "getMyAssignments",
});

export const getMyDeckProgress = createStandardThunk<StudySessionContract, "getMyDeckProgress">({
  typePrefix: "studySession/getMyDeckProgress",
  apiPath: API_PATH,
  opName: "getMyDeckProgress",
});

export const getMyReviews = createStandardThunk<StudySessionContract, "getMyReviews">({
  typePrefix: "studySession/getMyReviews",
  apiPath: API_PATH,
  opName: "getMyReviews",
});

export const submitReview = createStandardThunk<StudySessionContract, "submitReview">({
  typePrefix: "studySession/submitReview",
  apiPath: API_PATH,
  opName: "submitReview",
});

// No reducer cases: the learner never reads a complaint back, so nothing in this slice changes.
export const submitCardComplaint = createStandardThunk<StudySessionContract, "submitCardComplaint">({
  typePrefix: "studySession/submitCardComplaint",
  apiPath: API_PATH,
  opName: "submitCardComplaint",
});

const studySessionSlice = createSlice({
  name: "studySession",
  initialState,
  reducers: {
    /** A deck is being opened: nothing is decided until it has loaded, so the clock stops. */
    queueClockCleared(state) {
      state.queueAsOf = null;
    },
    /** The deck has loaded. The payload is the instant, taken by the caller, because a reducer must not read the time. */
    queueClockStarted(state, action: PayloadAction<string>) {
      state.queueAsOf = action.payload;
    },
    /** A decision point: an answer, the tab coming back, a wake-up time. Never backwards, and never starts a stopped clock. */
    queueClockAdvanced(state, action: PayloadAction<string>) {
      state.queueAsOf = advanceQueueClock({ current: state.queueAsOf, proposed: action.payload });
    },
    /** One press of "Study more", already worked out into plain data by `buildStudyMoreUpdate`. */
    studyMoreAdded(state, action: PayloadAction<StudyMoreUpdate>) {
      const { assignmentKey, ...update } = action.payload;
      state.studyMoreByAssignmentKey[assignmentKey] = mergeStudyMore({
        current: state.studyMoreByAssignmentKey[assignmentKey],
        update,
      });
    },
  },
  extraReducers: (builder) => {
    builder.addCase(getMyAssignments.fulfilled, (state, action) => {
      state.myAssignments = action.payload;
    });
    builder.addCase(getMyDeckProgress.fulfilled, (state, action) => {
      state.myDeckProgress = action.payload;
    });
    builder.addCase(getMyDeckCards.fulfilled, (state, action) => {
      state.myDeckCardsByAssignmentKey[action.meta.arg.params.assignmentKey] = action.payload;
    });
    builder.addCase(getMyReviews.fulfilled, (state, action) => {
      state.myReviewsByAssignmentKey[action.meta.arg.params.assignmentKey] = action.payload;
    });
    // Answers are optimistic: the next card must show at once, so the answer joins the list the
    // moment it is sent, carrying the frozen clock's instant (the same one `useSubmitReview` has just
    // moved the queue to), and the server's row replaces it by key. Without a started clock there is
    // no instant to give it, and no screen to show it on, so nothing is added.
    builder.addCase(submitReview.pending, (state, action) => {
      const { assignmentKey, reviewKey, cardKey, outcome } = action.meta.arg.params;
      if (state.queueAsOf === null) return;
      const reviews = state.myReviewsByAssignmentKey[assignmentKey] ?? [];
      if (reviews.some((review) => review.reviewKey === reviewKey)) return;
      state.myReviewsByAssignmentKey[assignmentKey] = [
        ...reviews,
        { reviewKey, cardKey, outcome, reviewedAt: state.queueAsOf },
      ];
    });
    builder.addCase(submitReview.fulfilled, (state, action) => {
      const { assignmentKey } = action.meta.arg.params;
      const reviews = state.myReviewsByAssignmentKey[assignmentKey] ?? [];
      const index = reviews.findIndex((review) => review.reviewKey === action.payload.reviewKey);
      // The server's row (its own time) replaces the optimistic one in place. A retry the server
      // recognized comes back as the stored row, so the key is found and nothing is added twice.
      state.myReviewsByAssignmentKey[assignmentKey] =
        index === -1
          ? [...reviews, action.payload]
          : reviews.map((review, position) => (position === index ? action.payload : review));
    });
    // A failed answer (the thunk has already toasted) is taken back, so the card returns to the queue.
    builder.addCase(submitReview.rejected, (state, action) => {
      const { assignmentKey, reviewKey } = action.meta.arg.params;
      const reviews = state.myReviewsByAssignmentKey[assignmentKey];
      if (!reviews) return;
      state.myReviewsByAssignmentKey[assignmentKey] = reviews.filter((review) => review.reviewKey !== reviewKey);
    });
    // Someone who is both manager and student can delete or replace an assignment in the same
    // session. This keeps their own lists from showing it, or the answers that went with it.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedAssignmentKeys = removedKeysFor({ result: action.payload, entity: "deckAssignment" });
      if (removedAssignmentKeys.size > 0) {
        state.myAssignments = state.myAssignments.filter(
          (assignment) => !removedAssignmentKeys.has(assignment.assignmentKey),
        );
        state.myDeckProgress = state.myDeckProgress.filter(
          (progress) => !removedAssignmentKeys.has(progress.assignmentKey),
        );
        for (const assignmentKey of removedAssignmentKeys) {
          delete state.myReviewsByAssignmentKey[assignmentKey];
          delete state.myDeckCardsByAssignmentKey[assignmentKey];
          delete state.studyMoreByAssignmentKey[assignmentKey];
        }
      }

      // A deleted card leaves the decks that held it. Its answers go through the reviewLog entity below.
      const removedCardKeys = removedKeysFor({ result: action.payload, entity: "studyCard" });
      if (removedCardKeys.size > 0) {
        for (const [assignmentKey, cards] of Object.entries(state.myDeckCardsByAssignmentKey)) {
          state.myDeckCardsByAssignmentKey[assignmentKey] = cards.filter((card) => !removedCardKeys.has(card.cardKey));
        }
        for (const progress of state.myDeckProgress) {
          progress.cardKeys = progress.cardKeys.filter((cardKey) => !removedCardKeys.has(cardKey));
        }
      }

      // A deleted card takes its answers with it, whichever assignment they were on.
      const removedReviewKeys = removedKeysFor({ result: action.payload, entity: "reviewLog" });
      if (removedReviewKeys.size > 0) {
        for (const [assignmentKey, reviews] of Object.entries(state.myReviewsByAssignmentKey)) {
          state.myReviewsByAssignmentKey[assignmentKey] = reviews.filter(
            (review) => !removedReviewKeys.has(review.reviewKey),
          );
        }
        for (const progress of state.myDeckProgress) {
          progress.reviews = progress.reviews.filter((review) => !removedReviewKeys.has(review.reviewKey));
        }
      }
    });
  },
});

export const studySessionActions = {
  ...studySessionSlice.actions,
  getMyAssignments,
  getMyDeckCards,
  getMyDeckProgress,
  getMyReviews,
  submitReview,
  submitCardComplaint,
};

export default studySessionSlice.reducer;
