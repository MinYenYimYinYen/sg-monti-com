import { REVIEW_OUTCOMES } from "@/app/studyDecks/studySections/studyCards/reviewLogs/reviewLogConst";

export type ReviewOutcome = (typeof REVIEW_OUTCOMES)[number];

/**
 * One answer to one card, append-only. This is the only stored record of study progress: where a
 * card stands (its phase, interval and due time) is derived from the answers in order, so a change
 * to the algorithm re-derives everyone's schedule from the same history. There is deliberately no
 * stored schedule, and no `cardSchedules` data module (see 01_dataRequirements.md).
 *
 * The key is minted client-side and the write is insert-only: a repeat of the same key (a retry, a
 * double click) changes nothing, because a second row would count as a second answer. Progress
 * belongs to the assignment, not the user, so a fresh assignment starts with no history.
 *
 * `reviewedAt` is a full ISO instant stamped by the server on insert, because a missed card comes
 * back in minutes and client clocks drift. Nothing here has `createdAt` or `updatedAt`: a row never
 * changes, and its own time is `reviewedAt`.
 *
 * `userName` is per-user data that only works with a login, so it is deleted with the user
 * (`deleteUserReferences`). `deckKey` is denormalized from the card, which never changes deck.
 */
export type ReviewLogDoc = {
  reviewKey: string;
  assignmentKey: string;
  userName: string;
  cardKey: string;
  deckKey: string;
  outcome: ReviewOutcome;
  reviewedAt: string;
};

/**
 * What the client sends to record an answer. The key is minted client-side when the learner
 * answers, so a retry repeats the same key. The user, the deck and the time are not here: the
 * server takes the user from the session, the deck from the card, and the time from its own clock.
 */
export type NewReviewParams = {
  reviewKey: string;
  assignmentKey: string;
  cardKey: string;
  outcome: ReviewOutcome;
};
