import { CreatedUpdated } from "@/lib/mongoose/mongooseTypes";
import type { DeletionResult } from "@/lib/relationalDelete/relationalDeleteTypes";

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
 */
export type SaveDeckAssignmentResult = DeletionResult & {
  assignment: DeckAssignmentDoc;
};
