import { useEffect } from "react";
import { useAppDispatch } from "@/lib/hooks/redux";
import { studySectionActions } from "@/app/studyDecks/studySections/studySectionSlice";
import type {
  ReorderStudySectionsParams,
  SaveStudySectionParams,
} from "@/app/studyDecks/studySections/StudySectionTypes";

/**
 * Loads the sections of these decks and returns the actions that save and reorder them. Call it
 * from a component inside the `studyDecks.read` gate (sections use the deck capabilities). Decks that
 * are already loaded are skipped, so asking for the same deck again is free.
 */
export function useStudySections(deckKeys: string[]) {
  const dispatch = useAppDispatch();

  useEffect(() => {
    dispatch(
      studySectionActions.getStudySectionsByDeck({
        params: { deckKeys },
        config: { loadingMsg: "Loading sections..." },
      }),
    );
  }, [dispatch, deckKeys]);

  /**
   * Saves one section under the key in `params`. Safe to repeat: a save with unchanged content
   * writes nothing. `force` is because a save is something the user asked for, and a failed one
   * must be able to run again. It resolves when the request has finished, whether it worked or not
   * (the thunk has already toasted a failure).
   */
  async function saveSection(params: SaveStudySectionParams) {
    await dispatch(
      studySectionActions.saveStudySection({
        params,
        config: { force: true, loadingMsg: "Saving section..." },
      }),
    );
  }

  /**
   * Loads one deck's sections again from the server, even though they were loaded before.
   */
  function reloadSections(deckKey: string) {
    dispatch(studySectionActions.deckMarkedStale(deckKey));
    dispatch(
      studySectionActions.getStudySectionsByDeck({
        params: { deckKeys: [deckKey] },
        config: { force: true, loadingMsg: "Reloading sections..." },
      }),
    );
  }

  /**
   * Puts a deck's sections in a new order. `params.sectionKeys` must be the deck's complete list.
   * `force` for the same reason as a save, and no success toast: moving a section is a small
   * action that repeats. A refused reorder means the list on screen is out of date, so the deck's
   * sections are loaded again (the thunk has already toasted why).
   */
  async function reorderSections(params: ReorderStudySectionsParams) {
    const result = await dispatch(
      studySectionActions.reorderStudySections({
        params,
        config: { force: true, showLoading: false },
      }),
    );
    if (result.meta.requestStatus === "rejected") reloadSections(params.deckKey);
  }

  return { saveSection, reorderSections, reloadSections };
}
