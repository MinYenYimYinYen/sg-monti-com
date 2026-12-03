import type { NewReviewParams, ReviewLogDoc } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

export type RepeatJudgment = { kind: "new" } | { kind: "repeat" } | { kind: "conflict" };

/**
 * Decides what to do with an answer whose key may already be stored. A log is insert-only, so the
 * same key arriving twice (a retry after a timeout, a double click) must change nothing: a second
 * row would count as a second answer. `repeat` means it is the same answer as the stored one, so
 * the caller returns the stored row. `conflict` means the key is taken by a different answer, which
 * a retry can never produce, so the caller refuses rather than hand back someone else's row.
 */
export function judgeStoredReview({
  stored,
  incoming,
  userName,
}: {
  stored: Pick<ReviewLogDoc, "userName" | "assignmentKey" | "cardKey" | "outcome"> | null;
  incoming: NewReviewParams;
  userName: string;
}): RepeatJudgment {
  if (stored === null) return { kind: "new" };
  const sameAnswer =
    stored.userName === userName &&
    stored.assignmentKey === incoming.assignmentKey &&
    stored.cardKey === incoming.cardKey &&
    stored.outcome === incoming.outcome;
  return sameAnswer ? { kind: "repeat" } : { kind: "conflict" };
}
