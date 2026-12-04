import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { STUDY_PROGRESS_STALE_MS } from "@/app/studyDecks/studyProgress/studyProgressConst";
import { studyProgressActions } from "@/app/studyDecks/studyProgress/studyProgressSlice";

/**
 * Loads the progress report for one deck, and returns a `refresh` that asks again. Call it from a
 * component inside the `studyProgress.read` gate, keyed by deck so it loads again for another deck.
 * Read the report with `studyProgressSelect.reportByDeckKey`.
 */
export function useStudyProgress({ deckKey }: { deckKey: string }) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      studyProgressActions.getDeckProgress({
        params: { deckKey },
        config: { loadingMsg: "Loading progress...", staleTime: STUDY_PROGRESS_STALE_MS },
      }),
    );
  }, [dispatch, deckKey]);

  function refresh() {
    dispatch(
      studyProgressActions.getDeckProgress({
        params: { deckKey },
        config: { loadingMsg: "Loading progress...", force: true },
      }),
    );
  }

  return { refresh };
}
