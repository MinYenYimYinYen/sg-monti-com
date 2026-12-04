import { useAppDispatch } from "@/lib/hooks/redux";
import { deckAssignmentActions } from "@/app/studyDecks/deckAssignments/deckAssignmentSlice";
import type { SaveDeckAssignmentParams } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

/**
 * The actions that save and remove an assignment, with no load. A component that only dispatches
 * uses this, so it never repeats the list load that `useDeckAssignments` owns.
 */
export function useDeckAssignmentActions() {
  const dispatch = useAppDispatch();

  /**
   * Saves one assignment under the key in `params`. Safe to repeat: a save with unchanged content
   * writes nothing. When `replacesAssignmentKey` is set the old assignment and its progress are
   * deleted, so the screen must have warned the manager first. A new assignment also gives the
   * learner the study access they lack, which the screen reads from `deckAssignmentSelect.saveNotice`.
   * `force` is because a save is something the user asked for, and a failed one must be able to run again.
   */
  function saveAssignment(params: SaveDeckAssignmentParams) {
    dispatch(
      deckAssignmentActions.saveDeckAssignment({
        params,
        config: { force: true, loadingMsg: "Saving assignment..." },
      }),
    );
  }

  /**
   * Unassigns. The progress that belongs to the assignment goes with it, so the screen must have
   * warned first (`useDeckAssignmentRemoval`).
   */
  function removeAssignment(assignmentKey: string) {
    dispatch(
      deckAssignmentActions.removeDeckAssignment({
        params: { assignmentKey },
        config: { force: true, loadingMsg: "Removing assignment..." },
      }),
    );
  }

  function dismissSaveNotice() {
    dispatch(deckAssignmentActions.saveNoticeDismissed());
  }

  return { saveAssignment, removeAssignment, dismissSaveNotice };
}
