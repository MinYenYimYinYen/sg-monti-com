import type { StudyConfig } from "@/app/studyDecks/studyConfigConst";
import type { CardSchedule, SchedulePhase } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import { capDueAtForGoal } from "@/app/studyDecks/studySections/studyCards/cardSchedules/goalDateCap";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

// The learning and relearning side of the scheduler: steps in minutes, and graduation to a review
// interval in days. Pure: no clock, no store. The caller passes the time of the answer.

export type SchedulingConfig = StudyConfig["scheduling"];

export type StepParams = {
  schedule: CardSchedule;
  answeredAt: string;
  goalDate: string | null;
  config: SchedulingConfig;
};

export function roundEase(ease: number): number {
  return Math.round(ease * 100) / 100;
}

export function clampIntervalDays({ days, config }: { days: number; config: SchedulingConfig }): number {
  return Math.min(config.maximumIntervalDays, Math.max(config.minimumIntervalDays, Math.round(days)));
}

function getSteps({ phase, config }: { phase: SchedulePhase; config: SchedulingConfig }): readonly number[] {
  return phase === "relearning" ? config.relearningStepsMinutes : config.learningStepsMinutes;
}

/** The due time of a review card, with the goal-date cap applied. */
export function buildReviewDueAt({
  intervalDays,
  answeredAt,
  goalDate,
  config,
}: {
  intervalDays: number;
  answeredAt: string;
  goalDate: string | null;
  config: SchedulingConfig;
}): string {
  const dueAt = dateTimeStrings.addDays({ instant: answeredAt, days: intervalDays });
  return capDueAtForGoal({ dueAt, answeredAt, goalDate, config });
}

export function buildNewSchedule({
  cardKey,
  answeredAt,
  config,
}: {
  cardKey: string;
  answeredAt: string;
  config: SchedulingConfig;
}): CardSchedule {
  return {
    cardKey,
    phase: "learning",
    stepIndex: 0,
    intervalDays: 0,
    easeFactor: config.startingEase,
    lapses: 0,
    firstReviewedAt: answeredAt,
    lastReviewedAt: answeredAt,
    dueAt: answeredAt,
  };
}

/** Moves a learning or relearning card forward one step, or graduates it when the steps run out. */
export function advanceStep({ schedule, answeredAt, goalDate, config }: StepParams): CardSchedule {
  const steps = getSteps({ phase: schedule.phase, config });
  const nextStepIndex = schedule.stepIndex + 1;
  if (nextStepIndex < steps.length) {
    return {
      ...schedule,
      stepIndex: nextStepIndex,
      dueAt: dateTimeStrings.addMinutes({ instant: answeredAt, minutes: steps[nextStepIndex] }),
    };
  }

  // A lapsed card keeps the interval it was left with. A new card starts at the graduating interval.
  const intervalDays = clampIntervalDays({
    days: schedule.phase === "relearning" ? schedule.intervalDays : config.graduatingIntervalDays,
    config,
  });
  return {
    ...schedule,
    phase: "review",
    stepIndex: 0,
    intervalDays,
    dueAt: buildReviewDueAt({ intervalDays, answeredAt, goalDate, config }),
  };
}

/** Sends a card back to the first of its learning or relearning steps. With no steps it graduates at once. */
export function restartSteps({
  schedule,
  phase,
  answeredAt,
  goalDate,
  config,
}: StepParams & { phase: SchedulePhase }): CardSchedule {
  const steps = getSteps({ phase, config });
  if (steps.length === 0) {
    // Index -1 so that advancing lands on the first step, or graduates when there are none.
    return advanceStep({ schedule: { ...schedule, phase, stepIndex: -1 }, answeredAt, goalDate, config });
  }
  return {
    ...schedule,
    phase,
    stepIndex: 0,
    dueAt: dateTimeStrings.addMinutes({ instant: answeredAt, minutes: steps[0] }),
  };
}
