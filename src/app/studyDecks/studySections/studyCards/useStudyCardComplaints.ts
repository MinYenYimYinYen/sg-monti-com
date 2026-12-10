import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { STUDY_CARD_COMPLAINTS_STALE_MS } from "@/app/studyDecks/studySections/studyCards/studyCardConst";
import { studyCardActions } from "@/app/studyDecks/studySections/studyCards/studyCardSlice";

/**
 * Loads the cards that have an open learner complaint. Call it only for a user who holds
 * `studyCards.delete` (the read is gated by it, and a load hook takes no permission flag): the
 * flash card admin and the notifications tray mount it behind that check, and the stale time keeps
 * the two from asking twice. Read the result with `studyCardSelect.complaintCards`,
 * `openComplaintCount` and the by-deck and by-section counts. Resolving a report is
 * `useResolveStudyCardComplaint`, which needs no load.
 */
export function useStudyCardComplaints() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      studyCardActions.getStudyCardComplaints({
        params: {},
        config: { loadingMsg: "Loading card complaints...", staleTime: STUDY_CARD_COMPLAINTS_STALE_MS },
      }),
    );
  }, [dispatch]);
}