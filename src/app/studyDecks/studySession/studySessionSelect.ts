import type { AppState } from "@/store";

const selectMyAssignments = (state: AppState) => state.studySession.myAssignments;
const selectMyReviewsByAssignmentKey = (state: AppState) => state.studySession.myReviewsByAssignmentKey;

export const studySessionSelect = {
  myAssignments: selectMyAssignments,
  myReviewsByAssignmentKey: selectMyReviewsByAssignmentKey,
};
