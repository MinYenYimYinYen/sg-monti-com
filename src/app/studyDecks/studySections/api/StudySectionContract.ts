import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";
import type {
  ReorderStudySectionsParams,
  SaveStudySectionParams,
  StudySectionDoc,
} from "@/app/studyDecks/studySections/StudySectionTypes";

export interface StudySectionContract extends ApiContract {
  /** Every section of these decks, in deck order then `sortOrder`. This is the author's view: a learner never sees sections. */
  getByDeck: {
    params: { deckKeys: string[] };
    result: DataResponse<StudySectionDoc[]>;
  };
  /**
   * Upsert on `sectionKey`. A save whose content matches what is stored writes nothing and leaves
   * `updatedAt` alone. The deck must exist, and a section stays in the deck it was made in: a
   * different `deckKey` on an existing section is refused.
   */
  save: {
    params: SaveStudySectionParams;
    result: DataResponse<StudySectionDoc>;
  };
  /**
   * Puts a deck's sections in a new order. `sectionKeys` must be exactly the deck's stored sections,
   * each once, or it is refused (the screen's list is out of date). Returns the deck's sections in
   * their new order.
   */
  reorder: {
    params: ReorderStudySectionsParams;
    result: DataResponse<StudySectionDoc[]>;
  };
  /** What deleting a section would do (it deletes its cards, with their reviews), so the UI can warn first. Reads only. */
  assessRemove: {
    params: { sectionKey: string };
    result: DataResponse<DeletionAssessment>;
  };
  /**
   * Deletes a section and whatever cascades from it: its cards, their reviews, and the pictures
   * nothing else shows. It assesses again first, so a warning that has gone stale cannot let a
   * delete through. A deck's last section may be deleted. The result lists every key removed, for
   * the slices.
   */
  remove: {
    params: { sectionKey: string };
    result: DataResponse<DeletionResult>;
  };
}
