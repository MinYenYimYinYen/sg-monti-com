import type { ReviewLogDoc } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

/**
 * One of the caller's own answers on an assignment. It leaves out who and which deck, because the
 * reviews are always asked for by assignment and the assignment is the caller's.
 */
export type MyReview = Pick<ReviewLogDoc, "reviewKey" | "cardKey" | "outcome" | "reviewedAt">;

/**
 * A deck as the studying user sees it: their own assignment joined with the deck. It carries the
 * assignment's key because progress belongs to the assignment, not to the user or the deck. It
 * leaves out who assigned it, which a student has no use for.
 *
 * A domain read model, not a screen: it lives in `studySession`, the lowest module that holds
 * everything it joins (see the nesting rule in src/app/agTest/planning/01_dataRequirements.md).
 */
export type MyDeckAssignment = {
  assignmentKey: string;
  deckKey: string;
  title: string;
  description: string;
  /** A calendar day, `yyyy-MM-dd`, or null when the manager set none. */
  goalDate: string | null;
};
