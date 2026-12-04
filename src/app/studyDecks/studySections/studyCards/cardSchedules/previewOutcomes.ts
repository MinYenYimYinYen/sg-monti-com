import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import { scheduleStep } from "@/app/studyDecks/studySections/studyCards/cardSchedules/scheduleStep";
import type { SchedulingConfig } from "@/app/studyDecks/studySections/studyCards/cardSchedules/stepProgression";
import { REVIEW_OUTCOMES } from "@/app/studyDecks/studySections/studyCards/reviewLogs/reviewLogConst";
import type { ReviewOutcome } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";

/** What pressing each button would do to the card. */
export type OutcomePreview = Record<ReviewOutcome, CardSchedule>;

/**
 * Runs the scheduler on the card as if each button were pressed at `asOf`, through the same
 * function a real answer goes through, so a hint can never disagree with what is later derived from
 * the log. Pass `null` for a card with no answers.
 */
export function previewOutcomes({
  cardKey,
  schedule,
  asOf,
  goalDate,
  config,
}: {
  cardKey: string;
  schedule: CardSchedule | null;
  asOf: string;
  goalDate: string | null;
  config: SchedulingConfig;
}): OutcomePreview {
  const [first, second] = REVIEW_OUTCOMES;
  const preview = (outcome: ReviewOutcome) =>
    scheduleStep({ cardKey, schedule, outcome, answeredAt: asOf, goalDate, config });
  return { [first]: preview(first), [second]: preview(second) } as OutcomePreview;
}
