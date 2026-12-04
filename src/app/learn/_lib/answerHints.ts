import type { AnswerHints } from "@/app/learn/_components/AnswerButtons";
import { describeInterval } from "@/app/learn/_lib/describeInterval";
import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import { previewOutcomes } from "@/app/studyDecks/studySections/studyCards/cardSchedules/previewOutcomes";
import { isStudyingAhead } from "@/app/studyDecks/studySections/studyCards/cardSchedules/scheduleTiming";
import type { SchedulingConfig } from "@/app/studyDecks/studySections/studyCards/cardSchedules/stepProgression";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

/**
 * True when the answer buttons should show their hint lines: always when the flag is on, and also
 * when a review card is studied before it is due, so the learner sees how far they are pushing the
 * schedule. It reads the card's own schedule, not which button was pressed, so it holds after a
 * reload. A new card has no schedule, so only the flag decides for it.
 */
export function shouldShowHints({
  showIntervalHints,
  schedule,
  now,
}: {
  showIntervalHints: boolean;
  schedule: CardSchedule | null;
  now: string;
}): boolean {
  return showIntervalHints || isStudyingAhead({ schedule, now });
}

/**
 * What each button would do, worded as a length of time, or null when no hint line is wanted. The
 * scheduler runs on the card as if each button were pressed at `asOf` (the frozen clock's instant,
 * the same one the card on screen was chosen at), through the same function a real answer goes
 * through, so a hint can never disagree with the schedule derived from the log later.
 */
export function buildAnswerHints({
  cardKey,
  schedule,
  asOf,
  goalDate,
  showIntervalHints,
  config,
}: {
  cardKey: string;
  schedule: CardSchedule | null;
  asOf: string;
  goalDate: string | null;
  showIntervalHints: boolean;
  config: SchedulingConfig;
}): AnswerHints | null {
  if (!shouldShowHints({ showIntervalHints, schedule, now: asOf })) return null;
  const outcomes = previewOutcomes({ cardKey, schedule, asOf, goalDate, config });
  const wait = (dueAt: string) => describeInterval(dateTimeStrings.minutesBetween({ from: asOf, to: dueAt }));
  return { knew: wait(outcomes.knew.dueAt), missed: wait(outcomes.missed.dueAt) };
}
