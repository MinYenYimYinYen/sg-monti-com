import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";
import type {
  ReorderStudyCardsParams,
  SaveStudyCardParams,
  StudyCardDoc,
} from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

export interface StudyCardContract extends ApiContract {
  /**
   * Every card of these decks, in deck order then `sortOrder`. `sortOrder` counts within a section,
   * so the screen groups by `sectionKey` and orders the sections itself. This is the author's view:
   * a learner reads cards through `studySession`.
   */
  getByDeck: {
    params: { deckKeys: string[] };
    result: DataResponse<StudyCardDoc[]>;
  };
  /**
   * Upsert on `cardKey`. A save whose content matches what is stored writes nothing and leaves
   * `updatedAt` alone. The section must exist and be in the card's own deck, a picture must exist,
   * and a card stays in the deck it was made in: a different `deckKey` on an existing card is
   * refused. A different `sectionKey` on an existing card moves it to that section of its deck.
   */
  save: {
    params: SaveStudyCardParams;
    result: DataResponse<StudyCardDoc>;
  };
  /**
   * Puts a section's cards in a new order. `cardKeys` must be exactly the section's stored cards,
   * each once, or it is refused (the screen's list is out of date). Returns the section's cards in
   * their new order.
   */
  reorder: {
    params: ReorderStudyCardsParams;
    result: DataResponse<StudyCardDoc[]>;
  };
  /** What deleting a card would do, so the UI can warn before the user confirms. Reads only. */
  assessRemove: {
    params: { cardKey: string };
    result: DataResponse<DeletionAssessment>;
  };
  /**
   * Deletes a card, and its picture if no other card shows it. It assesses again first, so a
   * warning that has gone stale cannot let a delete through. The result lists every key removed
   * (cards and pictures), for the slices.
   */
  remove: {
    params: { cardKey: string };
    result: DataResponse<DeletionResult>;
  };
}
