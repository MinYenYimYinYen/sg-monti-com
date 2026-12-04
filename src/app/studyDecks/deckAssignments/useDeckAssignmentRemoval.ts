import { useAppDispatch } from "@/lib/hooks/redux";
import { deckAssignmentActions } from "@/app/studyDecks/deckAssignments/deckAssignmentSlice";
import type { AssignmentReplacement } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

/**
 * The steps of deleting an assignment: start (the server works out how much progress goes with
 * it), then confirm or cancel. Actions only; the dialog reads `deckAssignmentSelect.removalReview`.
 * The same warning serves a replacement: `startRemoval` is given the new assignment as
 * `replacement`, and the dialog saves it with `replacesAssignmentKey` on confirm. The delete is
 * checked again on the server, so a stale warning cannot let one through.
 */
export function useDeckAssignmentRemoval() {
  const dispatch = useAppDispatch();

  function startRemoval({
    assignmentKey,
    replacement,
  }: {
    assignmentKey: string;
    /** The new assignment to save in its place, or null for a plain unassign. */
    replacement: AssignmentReplacement | null;
  }) {
    dispatch(deckAssignmentActions.removalStarted({ assignmentKey, replacement }));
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
