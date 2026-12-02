import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { studyCardActions } from "@/app/studyDecks/studyCards/studyCardSlice";
import type { SaveStudyCardParams } from "@/app/studyDecks/studyCards/StudyCardTypes";

/**
 * Loads the cards of these decks and returns the action that saves one. Call it from a component
 * inside the `studyCards.read` gate. Decks that are already loaded are skipped, so asking for the
 * same deck again is free.
 */
export function useStudyCards(deckKeys: string[]) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      studyCardActions.getStudyCardsByDeck({
        params: { deckKeys },
        config: { loadingMsg: "Loading cards..." },
      }),
    );
  }, [dispatch, deckKeys]);

  /**
   * Saves one card under the key in `params`. Safe to repeat: a save with unchanged content writes
   * nothing. `force` is because a save is something the user asked for, and a failed one must be
   * able to run again.
   */
  function saveCard(params: SaveStudyCardParams) {
    dispatch(
      studyCardActions.saveStudyCard({
        params,
        config: { force: true, loadingMsg: "Saving card...", successMsg: "Card saved." },
      }),
    );
  }

  return { saveCard };
}
