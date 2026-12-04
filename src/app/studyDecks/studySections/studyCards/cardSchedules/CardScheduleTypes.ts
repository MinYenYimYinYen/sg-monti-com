import type { ReviewLogDoc } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

export type SchedulePhase = "learning" | "review" | "relearning";

/**
 * Where one card stands for one assignment. Never stored: it is folded from the answers in order
 * (`deriveSchedules`), so a change to the algorithm or the goal date re-derives it with no migration.
 *
 * `intervalDays` is the interval the algorithm earned, and the goal-date cap never touches it: the
 * cap moves only `dueAt`, and only earlier. `dueAt` is an ISO instant.
 */
export type CardSchedule = {
  cardKey: string;
  phase: SchedulePhase;
  /** The position in the learning or relearning steps. Meaningless in the review phase. */
  stepIndex: number;
  intervalDays: number;
  easeFactor: number;
  lapses: number;
  firstReviewedAt: string;
  lastReviewedAt: string;
  dueAt: string;
};

/** What the fold needs from an answer. A stored `ReviewLogDoc` and the learner's `MyReview` both fit. */
export type ScheduledAnswer = Pick<ReviewLogDoc, "cardKey" | "outcome" | "reviewedAt">;
