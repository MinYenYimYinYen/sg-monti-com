import { useAppDispatch } from "@/lib/hooks/redux";
import { studyDeckActions } from "@/app/studyDecks/studyDeckSlice";

/**
 * The steps of deleting a deck: start (the server works out what it would affect), then confirm
 * or cancel. Actions only; the dialog reads `studyDeckSelect.removalReview`. The delete itself is
 * checked again on the server, so a stale warning cannot let one through.
 */
export function useStudyDeckRemoval() {
  const dispatch = useAppDispatch();

  function startRemoval(deckKey: string) {
    dispatch(studyDeckActions.removalStarted(deckKey));
    dispatch(
      studyDeckActions.assessRemoveStudyDeck({
        params: { deckKey },
        // A fresh answer every time: what hangs off a deck can change between two clicks.
        config: { force: true, showLoading: false },
      }),
    );
  }

  function cancelRemoval() {
    dispatch(studyDeckActions.removalCancelled());
  }

  function confirmRemoval(deckKey: string) {
    dispatch(
      studyDeckActions.removeStudyDeck({
        params: { deckKey },
        config: { force: true, loadingMsg: "Deleting deck...", successMsg: "Deck deleted." },
      }),
    );
  }

  return { startRemoval, cancelRemoval, confirmRemoval };
}
