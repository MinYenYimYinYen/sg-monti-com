import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { studyCardActions } from "@/app/studyDecks/studySections/studyCards/studyCardSlice";
import type {
  ReorderStudyCardsParams,
  SaveStudyCardParams,
} from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/**
 * Loads the cards of these decks and returns the actions that save and reorder them. Call it from a
 * component inside the `studyCards.read` gate. Decks that are already loaded are skipped, so asking
 * for the same deck again is free.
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

  /**
   * Puts a section's cards in a new order. `params.cardKeys` must be the section's complete list.
   * `force` for the same reason as a save, and no success toast: moving a card is a small action
   * that repeats.
   */
  function reorderCards(params: ReorderStudyCardsParams) {
    dispatch(
      studyCardActions.reorderStudyCards({
        params,
        config: { force: true, showLoading: false },
      }),
    );
  }

  return { saveCard, reorderCards };
}
