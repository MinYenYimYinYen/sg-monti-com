import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { SaveStudyCardParams, StudyCardDoc } from "@/app/studyDecks/studyCards/StudyCardTypes";

export interface StudyCardContract extends ApiContract {
  /** Every card of these decks, in deck order then `sortOrder`. This is the author's view: the student view arrives with `deckAssignments`. */
  getByDeck: {
    params: { deckKeys: string[] };
    result: DataResponse<StudyCardDoc[]>;
  };
  /**
   * Upsert on `cardKey`. A save whose content matches what is stored writes nothing and leaves
   * `updatedAt` alone. The deck must exist, a picture must exist, and a card stays in the deck it
   * was made in: a different `deckKey` on an existing card is refused.
   */
  save: {
    params: SaveStudyCardParams;
    result: DataResponse<StudyCardDoc>;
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
