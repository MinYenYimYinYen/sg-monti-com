import { ApiContract } from "@/lib/api/types/ApiContract";
import { DataResponse } from "@/lib/api/types/responses";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";
import type {
  DeckAssignmentDoc,
  SaveDeckAssignmentParams,
  SaveDeckAssignmentResult,
} from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";

export interface DeckAssignmentContract extends ApiContract {
  /** Every assignment of every user. This is the manager's view: a student reads their own through `studySession.getMyAssignments`. */
  getAll: {
    params: Record<string, never>;
    result: DataResponse<DeckAssignmentDoc[]>;
  };
  /**
   * Upsert on `assignmentKey`. For an existing key only `goalDate` can change, and an identical
   * save writes nothing. For a new key the deck and the user must exist, and a user has at most one
   * live assignment of a deck: if there is one, the save is refused unless `replacesAssignmentKey`
   * names it, in which case it is deleted first (with its schedules and review logs) and this one
   * starts fresh. The result lists whatever the replacement removed, for the slices.
   *
   * Replacing also needs `deckAssignments.delete`, since it deletes the old progress.
   *
   * A new assignment also gives the learner the study access they lack
   * (`STUDY_LEARNER_CAPABILITIES`), under the Users screen's no-escalation rule: a manager who does
   * not hold them is refused before anything changes. `grantedCapabilities` lists what was newly
   * given. Unassigning never takes access back.
   */
  save: {
    params: SaveDeckAssignmentParams;
    result: DataResponse<SaveDeckAssignmentResult>;
  };
  /**
   * What deleting an assignment would do (how many reviews go with it), so the UI can warn before
   * the user confirms an unassign, or a replacement: a replacement deletes the old assignment the
   * same way. Reads only.
   */
  assessRemove: {
    params: { assignmentKey: string };
    result: DataResponse<DeletionAssessment>;
  };
  /**
   * Unassigns: deletes the assignment and, through the registry, whatever progress hangs off it.
   * Re-assigning later is a fresh start.
   */
  remove: {
    params: { assignmentKey: string };
    result: DataResponse<DeletionResult>;
  };
}
