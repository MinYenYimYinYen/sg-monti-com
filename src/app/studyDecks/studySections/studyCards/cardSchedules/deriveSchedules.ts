import type { CardSchedule, ScheduledAnswer } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import { scheduleStep } from "@/app/studyDecks/studySections/studyCards/cardSchedules/scheduleStep";
import type { SchedulingConfig } from "@/app/studyDecks/studySections/studyCards/cardSchedules/stepProgression";

/**
 * Orders answers by time. The sort is stable, so two answers with the same instant keep the order
 * they arrived in.
 */
export function sortAnswersByTime<TAnswer extends ScheduledAnswer>(answers: readonly TAnswer[]): TAnswer[] {
  return [...answers].sort((a, b) => (a.reviewedAt < b.reviewedAt ? -1 : a.reviewedAt > b.reviewedAt ? 1 : 0));
}

/**
 * Folds one assignment's answers, in order, into where each answered card stands. A card with no
 * answers has no entry: it is new. The goal-date cap is applied inside the fold, so a manager moving
 * the goal date re-derives every card correctly from the same history.
 */
export function deriveSchedules({
  answers,
  goalDate,
  config,
}: {
  answers: readonly ScheduledAnswer[];
  goalDate: string | null;
  config: SchedulingConfig;
}): Record<string, CardSchedule> {
  const schedules: Record<string, CardSchedule> = {};
  for (const answer of sortAnswersByTime(answers)) {
    schedules[answer.cardKey] = scheduleStep({
      cardKey: answer.cardKey,
      schedule: schedules[answer.cardKey] ?? null,
      outcome: answer.outcome,
      answeredAt: answer.reviewedAt,
      goalDate,
      config,
    });
  }
  return schedules;
}
