import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { STUDY_CARD_COUNTS_STALE_MS } from "@/app/studyDecks/studySections/studyCards/studyCardConst";
import { studyCardActions } from "@/app/studyDecks/studySections/studyCards/studyCardSlice";

/**
 * Loads how many cards each section holds, for the deck and section lists, without loading the
 * cards. Call it from a component inside the `studyCards.read` gate. Read the counts with
 * `studyCardSelect.cardCountByDeckKey` and `cardCountBySectionKey`. They may be behind by up to the
 * stale time while cards are edited.
 */
export function useStudyCardCounts() {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      studyCardActions.getStudyCardCounts({
        params: {},
        config: { loadingMsg: "Loading card counts...", staleTime: STUDY_CARD_COUNTS_STALE_MS },
      }),
    );
  }, [dispatch]);
}
