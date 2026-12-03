import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { STUDY_SESSION_STALE_MS } from "@/app/studyDecks/studySession/studySessionConst";
import { studySessionActions } from "@/app/studyDecks/studySession/studySessionSlice";
import type { NewReviewParams } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

/**
 * Loads the decks assigned to the signed-in user. Call it from a component inside the
 * `studySession.read` gate. Read the result with `useSelector(studySessionSelect.myAssignments)`.
 */
export function useStudySession() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      studySessionActions.getMyAssignments({
        params: {},
        config: { loadingMsg: "Loading your decks...", staleTime: STUDY_SESSION_STALE_MS },
      }),
    );
  }, [dispatch]);
}

/**
 * Loads the signed-in user's answers on one assignment, the input the schedule is derived from.
 * Mount it with a `key` of the assignment. Read them with
 * `useSelector(studySessionSelect.myReviewsByAssignmentKey)`. Always fetched fresh (`force`),
 * because a stale history would show a card as due that was already answered on another device.
 */
export function useMyReviews(assignmentKey: string) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      studySessionActions.getMyReviews({
        params: { assignmentKey },
        config: { force: true, loadingMsg: "Loading your progress..." },
      }),
    );
  }, [dispatch, assignmentKey]);
}

/**
 * Returns the action that records one answer. The caller mints `reviewKey` with
 * `crypto.randomUUID()` when the card is first shown (not when a button is pressed), so a retry of
 * the same answer repeats the key and the server counts it once. `force` is because a failed
 * answer must be able to run again, and the server deduplicates, not the thunk.
 */
export function useSubmitReview() {
  const dispatch = useAppDispatch();

  function submitReview(params: NewReviewParams) {
    dispatch(studySessionActions.submitReview({ params, config: { force: true, showLoading: false } }));
  }

  return { submitReview };
}
