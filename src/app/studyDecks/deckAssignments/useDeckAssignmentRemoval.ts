import { useAppDispatch } from "@/lib/hooks/redux";
import { deckAssignmentActions } from "@/app/studyDecks/deckAssignments/deckAssignmentSlice";

/**
 * The steps of deleting an assignment: start (the server works out how much progress goes with
 * it), then confirm or cancel. Actions only; the dialog reads `deckAssignmentSelect.removalReview`.
 * The same warning serves a replacement: the screen starts a removal of the old assignment, and on
 * confirm saves the new one with `replacesAssignmentKey`. The delete is checked again on the
 * server, so a stale warning cannot let one through.
 */
export function useDeckAssignmentRemoval() {
  const dispatch = useAppDispatch();

  function startRemoval(assignmentKey: string) {
    dispatch(deckAssignmentActions.removalStarted(assignmentKey));
    dispatch(
      deckAssignmentActions.assessRemoveDeckAssignment({
        params: { assignmentKey },
        // A fresh answer every time: the student may have studied between two clicks.
        config: { force: true, showLoading: false },
      }),
    );
  }

  function cancelRemoval() {
    dispatch(deckAssignmentActions.removalCancelled());
  }

  return { startRemoval, cancelRemoval };
}
