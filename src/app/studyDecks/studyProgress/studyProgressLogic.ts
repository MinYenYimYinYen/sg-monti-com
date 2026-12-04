import type { DeckAssignmentDoc } from "@/app/studyDecks/deckAssignments/DeckAssignmentTypes";
import { MS_PER_DAY, STUDY_PROGRESS_RECENT_DAYS } from "@/app/studyDecks/studyProgress/studyProgressConst";
import type { AssignmentProgress, ReviewAggregate } from "@/app/studyDecks/studyProgress/StudyProgressTypes";

/**
 * The instant a recent answer must be at or after, for a report made at `now` (both ISO instants).
 * Reviews store `reviewedAt` as an ISO string, which sorts the same as time, so the database can
 * compare it as text.
 */
export function recentWindowStart(now: string): string {
  return new Date(Date.parse(now) - STUDY_PROGRESS_RECENT_DAYS * MS_PER_DAY).toISOString();
}

/** Whole days from `earlier` to `now`, never negative (a server clock a hair behind another's is not "-1 days"). */
export function wholeDaysBetween({ earlier, now }: { earlier: string; now: string }): number {
  return Math.max(0, Math.floor((Date.parse(now) - Date.parse(earlier)) / MS_PER_DAY));
}

/**
 * Joins every assignment of a deck with its answers' totals, and puts the people who need a look
 * first: those who have never answered, then those who have been away longest. The rest tie-break
 * on login so the order is stable between refreshes. An assignment with no aggregate has no answers.
 * `now` is passed in, as the scheduler's clock will be, so the rule can be tested with fixed times.
 */
export function buildProgressRows({
  assignments,
  aggregates,
  now,
}: {
  assignments: readonly Pick<DeckAssignmentDoc, "assignmentKey" | "userName" | "goalDate">[];
  aggregates: readonly ReviewAggregate[];
  now: string;
}): AssignmentProgress[] {
  const aggregateByAssignmentKey = new Map(aggregates.map((aggregate) => [aggregate.assignmentKey, aggregate] as const));

  const rows = assignments.map((assignment): AssignmentProgress => {
    const aggregate = aggregateByAssignmentKey.get(assignment.assignmentKey);
    return {
      assignmentKey: assignment.assignmentKey,
      userName: assignment.userName,
      goalDate: assignment.goalDate,
      answerCount: aggregate?.answerCount ?? 0,
      knewCount: aggregate?.knewCount ?? 0,
      recentAnswerCount: aggregate?.recentAnswerCount ?? 0,
      cardsSeen: aggregate?.cardsSeen ?? 0,
      lastAnsweredAt: aggregate?.lastAnsweredAt ?? null,
      daysSinceLastAnswer: aggregate ? wholeDaysBetween({ earlier: aggregate.lastAnsweredAt, now }) : null,
    };
  });

  return rows.sort((first, second) => {
    if (first.daysSinceLastAnswer === null && second.daysSinceLastAnswer !== null) return -1;
    if (first.daysSinceLastAnswer !== null && second.daysSinceLastAnswer === null) return 1;
    if (first.daysSinceLastAnswer !== null && second.daysSinceLastAnswer !== null) {
      const awayDifference = second.daysSinceLastAnswer - first.daysSinceLastAnswer;
      if (awayDifference !== 0) return awayDifference;
    }
    return first.userName.localeCompare(second.userName, undefined, { sensitivity: "base" });
  });
}
