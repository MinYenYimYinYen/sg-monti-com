import { createSlice } from "@reduxjs/toolkit";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import { isDeletionResultAction, removedKeysFor } from "@/lib/relationalDelete/deletionResultMatcher";
import type { StudySessionContract } from "@/app/studyDecks/studySession/api/StudySessionContract";
import type { MyDeckAssignment, MyReview } from "@/app/studyDecks/studySession/StudySessionTypes";

type StudySessionState = {
  myAssignments: MyDeckAssignment[];
  /** The caller's answers, oldest first, by assignment. An assignment not loaded is absent: read it with `?? []`. */
  myReviewsByAssignmentKey: Record<string, MyReview[]>;
};

const initialState: StudySessionState = {
  myAssignments: [],
  myReviewsByAssignmentKey: {},
};

const API_PATH = "/studyDecks/studySession/api";

export const getMyAssignments = createStandardThunk<StudySessionContract, "getMyAssignments">({
  typePrefix: "studySession/getMyAssignments",
  apiPath: API_PATH,
  opName: "getMyAssignments",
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

const studySessionSlice = createSlice({
  name: "studySession",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder.addCase(getMyAssignments.fulfilled, (state, action) => {
      state.myAssignments = action.payload;
    });
    builder.addCase(getMyReviews.fulfilled, (state, action) => {
      state.myReviewsByAssignmentKey[action.meta.arg.params.assignmentKey] = action.payload;
    });
    builder.addCase(submitReview.fulfilled, (state, action) => {
      const { assignmentKey } = action.meta.arg.params;
      const reviews = state.myReviewsByAssignmentKey[assignmentKey] ?? [];
      // A retry that the server recognized comes back as the stored row, so it must not be added twice.
      if (reviews.some((review) => review.reviewKey === action.payload.reviewKey)) return;
      state.myReviewsByAssignmentKey[assignmentKey] = [...reviews, action.payload];
    });
    // Someone who is both manager and student can delete or replace an assignment in the same
    // session. This keeps their own lists from showing it, or the answers that went with it.
    builder.addMatcher(isDeletionResultAction, (state, action) => {
      const removedAssignmentKeys = removedKeysFor({ result: action.payload, entity: "deckAssignment" });
      if (removedAssignmentKeys.size > 0) {
        state.myAssignments = state.myAssignments.filter(
          (assignment) => !removedAssignmentKeys.has(assignment.assignmentKey),
        );
        for (const assignmentKey of removedAssignmentKeys) delete state.myReviewsByAssignmentKey[assignmentKey];
      }

      // A deleted card takes its answers with it, whichever assignment they were on.
      const removedReviewKeys = removedKeysFor({ result: action.payload, entity: "reviewLog" });
      if (removedReviewKeys.size > 0) {
        for (const [assignmentKey, reviews] of Object.entries(state.myReviewsByAssignmentKey)) {
          state.myReviewsByAssignmentKey[assignmentKey] = reviews.filter(
            (review) => !removedReviewKeys.has(review.reviewKey),
          );
        }
      }
    });
  },
});

export const studySessionActions = {
  getMyAssignments,
  getMyReviews,
  submitReview,
};

export default studySessionSlice.reducer;
