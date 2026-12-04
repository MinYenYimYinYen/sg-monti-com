import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { DECK_ASSIGNMENT_LIST_STALE_MS } from "@/app/studyDecks/deckAssignments/deckAssignmentConst";
import { deckAssignmentActions } from "@/app/studyDecks/deckAssignments/deckAssignmentSlice";
import { useDeckAssignmentActions } from "@/app/studyDecks/deckAssignments/useDeckAssignmentActions";

/**
 * Loads every assignment and returns the actions that save and remove one. Call it once, from a
 * component inside the `deckAssignments.read` gate. A component that only needs the actions uses
 * `useDeckAssignmentActions`.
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

  return useDeckAssignmentActions();
}
