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
   * able to run again. It resolves when the request has finished, whether it worked or not (the
   * thunk has already toasted a failure), so a dialog can close once the save is done.
   */
  async function saveCard(params: SaveStudyCardParams) {
    await dispatch(
      studyCardActions.saveStudyCard({
        params,
        config: { force: true, loadingMsg: "Saving card..." },
      }),
    );
  }

  /**
   * Loads one deck's cards again from the server, even though they were loaded before.
   */
  function reloadCards(deckKey: string) {
    dispatch(studyCardActions.deckMarkedStale(deckKey));
    dispatch(
      studyCardActions.getStudyCardsByDeck({
        params: { deckKeys: [deckKey] },
        config: { force: true, loadingMsg: "Reloading cards..." },
      }),
    );
  }

  /**
   * Puts a section's cards in a new order. `params.cardKeys` must be the section's complete list.
   * `force` for the same reason as a save, and no success toast: moving a card is a small action
   * that repeats. A refused reorder means the list on screen is out of date, so the cards of this
   * hook's decks are loaded again (the thunk has already toasted why).
   */
  async function reorderCards(params: ReorderStudyCardsParams) {
    const result = await dispatch(
      studyCardActions.reorderStudyCards({
        params,
        config: { force: true, showLoading: false },
      }),
    );
    if (result.meta.requestStatus === "rejected") {
      for (const deckKey of deckKeys) reloadCards(deckKey);
    }
  }

  return { saveCard, reorderCards, reloadCards };
}
