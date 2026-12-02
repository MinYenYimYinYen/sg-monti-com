import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { DECK_ASSIGNMENT_LIST_STALE_MS } from "@/app/studyDecks/deckAssignments/deckAssignmentConst";
import { deckAssignmentActions } from "@/app/studyDecks/deckAssignments/deckAssignmentSlice";
import type { SaveDeckAssignmentParams } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

/**
 * Loads every assignment and returns the actions that save and remove one. Call it from a
 * component inside the `deckAssignments.read` gate.
 */
export function useDeckAssignments() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      deckAssignmentActions.getAllDeckAssignments({
        params: {},
        config: { loadingMsg: "Loading assignments...", staleTime: DECK_ASSIGNMENT_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);

  /**
   * Saves one assignment under the key in `params`. Safe to repeat: a save with unchanged content
   * writes nothing. When `replacesAssignmentKey` is set the old assignment and its progress are
   * deleted, so the screen must have warned the manager first. `force` is because a save is
   * something the user asked for, and a failed one must be able to run again.
   */
  function saveAssignment(params: SaveDeckAssignmentParams) {
    dispatch(
      deckAssignmentActions.saveDeckAssignment({
        params,
        config: { force: true, loadingMsg: "Saving assignment...", successMsg: "Assignment saved." },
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
        config: { force: true, loadingMsg: "Removing assignment...", successMsg: "Assignment removed." },
      }),
    );
  }

  return { saveAssignment, removeAssignment };
}
