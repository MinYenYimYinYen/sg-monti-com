import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";
import type { SaveStudyDeckParams, StudyDeckDoc } from "@/app/studyDecks/StudyDeckTypes";

export interface StudyDeckContract extends ApiContract {
  /** Every deck, in every status. This is the author's view: the student view filters by assignment and arrives with `deckAssignments`. */
  getAll: {
    params: Record<string, never>;
    result: DataResponse<StudyDeckDoc[]>;
  };
  /**
   * Upsert on `deckKey`. A save whose content matches what is stored writes nothing and leaves
   * `updatedAt` alone. `createdBySaId` is set on insert only.
   */
  save: {
    params: SaveStudyDeckParams;
    result: DataResponse<StudyDeckDoc>;
  };
  /** What deleting a deck would do, so the UI can warn before the user confirms. Reads only. */
  assessRemove: {
    params: { deckKey: string };
    result: DataResponse<DeletionAssessment>;
  };
  /**
   * Deletes a deck and whatever cascades from it, unless something blocks it. It assesses again
   * first, so a warning that has gone stale cannot let a delete through. The result lists the keys
   * removed, for the slices.
   */
  remove: {
    params: { deckKey: string };
    result: DataResponse<DeletionResult>;
  };
}
