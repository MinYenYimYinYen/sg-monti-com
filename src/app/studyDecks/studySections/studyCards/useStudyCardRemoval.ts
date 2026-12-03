import { useAppDispatch } from "@/lib/hooks/redux";
import { studyCardActions } from "@/app/studyDecks/studySections/studyCards/studyCardSlice";

/**
 * The steps of deleting a card: start (the server works out what it would affect), then confirm
 * or cancel. Actions only; the dialog reads `studyCardSelect.removalReview`. The delete itself is
 * checked again on the server, so a stale warning cannot let one through.
 */
export function useStudyCardRemoval() {
  const dispatch = useAppDispatch();

  function startRemoval(cardKey: string) {
    dispatch(studyCardActions.removalStarted(cardKey));
    dispatch(
      studyCardActions.assessRemoveStudyCard({
        params: { cardKey },
        // A fresh answer every time: what hangs off a card can change between two clicks.
        config: { force: true, showLoading: false },
      }),
    );
  }

  function cancelRemoval() {
    dispatch(studyCardActions.removalCancelled());
  }

  function confirmRemoval(cardKey: string) {
    dispatch(
      studyCardActions.removeStudyCard({
        params: { cardKey },
        config: { force: true, loadingMsg: "Deleting card...", successMsg: "Card deleted." },
      }),
    );
  }

  return { startRemoval, cancelRemoval, confirmRemoval };
}
