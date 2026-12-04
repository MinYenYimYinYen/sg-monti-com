import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";
import type { DeletionAssessment, DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";

/**
 * One user's attempt at one deck. Progress (the `reviewLogs`, and the schedule derived from them)
 * belongs to the assignment, not to the user, so assigning the same deck again later is a fresh
 * start with no history. A user and deck have at most one live assignment at a time: the `save` op enforces it,
 * and the database does not, so a second attempt can replace the first.
 *
 * `userName` is per-user data that only works with a login, so it is deleted with the user
 * (`deleteUserReferences`). `assignedBySaId` records who assigned it and is kept
 * (src/lib/mongoose/mongo.readme.md section 4). Both are set on insert only.
 *
 * `goalDate` is a calendar day (`yyyy-MM-dd`) the manager wants the deck finished by, or null.
 */
export type DeckAssignmentDoc = CreatedUpdated & {
  assignmentKey: string;
  userName: string;
  deckKey: string;
  assignedBySaId: string;
  goalDate: string | null;
};

/**
 * What the client sends to save an assignment. The key is minted client-side. For an existing key
 * only `goalDate` can change. `replacesAssignmentKey` matters only when the key is new: it names
 * the live assignment of the same user and deck that this one replaces, or null when the user does
 * not have one.
 */
export type SaveDeckAssignmentParams = {
  assignmentKey: string;
  userName: string;
  deckKey: string;
  goalDate: string | null;
  replacesAssignmentKey: string | null;
};

/**
 * The saved assignment, plus whatever a replacement deleted. Shaped as a `DeletionResult` on
 * purpose, so any slice that holds records of a replaced assignment drops them through
 * `isDeletionResultAction`, the same as after a `remove`.
 *
 * `grantedCapabilities` is what the learner was newly given so they can study (empty when they
 * already could), so the screen can say so.
 */
export type SaveDeckAssignmentResult = DeletionResult & {
  assignment: DeckAssignmentDoc;
  grantedCapabilities: string[];
};
/**
 * The new assignment that takes the place of an existing one ("start fresh"). The old assignment and
 * its progress are deleted when the manager confirms, so this waits in the removal review until then.
 */
export type AssignmentReplacement = Pick<SaveDeckAssignmentParams, "assignmentKey" | "userName" | "deckKey" | "goalDate">;

/**
 * A delete the manager has started and not yet confirmed: an unassign (`replacement` is null), or the
 * old assignment a new one would replace. `assessment` is null while the server is still working out
 * what would go with it (the reviews). Held in the slice, not the component, so the dialog never has
 * to read a thunk's result.
 */
export type DeckAssignmentRemovalReview = {
  assignmentKey: string;
  replacement: AssignmentReplacement | null;
  assessment: DeletionAssessment | null;
};

/** Shown after a save that gave the learner study access, so the manager knows it happened. */
export type DeckAssignmentSaveNotice = {
  userName: string;
  grantedCapabilities: string[];
};