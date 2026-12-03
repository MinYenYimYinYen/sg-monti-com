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
   * must be able to run again.
   */
  function saveSection(params: SaveStudySectionParams) {
    dispatch(
      studySectionActions.saveStudySection({
        params,
        config: { force: true, loadingMsg: "Saving section...", successMsg: "Section saved." },
      }),
    );
  }

  /**
   * Puts a deck's sections in a new order. `params.sectionKeys` must be the deck's complete list.
   * `force` for the same reason as a save, and no success toast: moving a section is a small
   * action that repeats.
   */
  function reorderSections(params: ReorderStudySectionsParams) {
    dispatch(
      studySectionActions.reorderStudySections({
        params,
        config: { force: true, showLoading: false },
      }),
    );
  }

  return { saveSection, reorderSections };
}
