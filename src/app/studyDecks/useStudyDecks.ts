import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { STUDY_DECK_LIST_STALE_MS } from "@/app/studyDecks/studyDeckConst";
import { studyDeckActions } from "@/app/studyDecks/studyDeckSlice";
import type { SaveStudyDeckParams } from "@/app/studyDecks/StudyDeckTypes";

/**
 * Loads every deck and returns the action that saves one. Call it from a component inside the
 * `studyDecks.read` gate.
 */
export function useStudyDecks() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      studyDeckActions.getAllStudyDecks({
        params: {},
        config: { loadingMsg: "Loading decks...", staleTime: STUDY_DECK_LIST_STALE_MS },
      }),
    );
  }, [dispatch]);

  /**
   * Saves one deck under the key in `params`. Safe to repeat: a save with unchanged content writes
   * nothing. `force` is because a save is something the user asked for, and a failed one must be
   * able to run again. It resolves when the request has finished, whether it worked or not (the
   * thunk has already toasted a failure), so a caller can wait for it, such as a dialog that closes
   * once the save is done. A successful save shows no toast.
   */
  async function saveDeck(params: SaveStudyDeckParams) {
    await dispatch(
      studyDeckActions.saveStudyDeck({
        params,
        config: { force: true, loadingMsg: "Saving deck..." },
      }),
    );
  }

  return { saveDeck };
}
