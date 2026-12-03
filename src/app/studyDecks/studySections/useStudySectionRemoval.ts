import { useAppDispatch } from "@/lib/hooks/redux";
import { studySectionActions } from "@/app/studyDecks/studySections/studySectionSlice";

/**
 * The steps of deleting a section: start (the server works out what it would affect, which is its
 * cards, their reviews and the pictures nothing else shows), then confirm or cancel. Actions only;
 * the dialog reads `studySectionSelect.removalReview`. The delete itself is checked again on the
 * server, so a stale warning cannot let one through.
 */
export function useStudySectionRemoval() {
  const dispatch = useAppDispatch();

  function startRemoval(sectionKey: string) {
    dispatch(studySectionActions.removalStarted(sectionKey));
    dispatch(
      studySectionActions.assessRemoveStudySection({
        params: { sectionKey },
        // A fresh answer every time: what hangs off a section can change between two clicks.
        config: { force: true, showLoading: false },
      }),
    );
  }

  function cancelRemoval() {
    dispatch(studySectionActions.removalCancelled());
  }

  function confirmRemoval(sectionKey: string) {
    dispatch(
      studySectionActions.removeStudySection({
        params: { sectionKey },
        config: { force: true, loadingMsg: "Deleting section...", successMsg: "Section deleted." },
      }),
    );
  }

  return { startRemoval, cancelRemoval, confirmRemoval };
}
