import type { ReviewOutcome } from "@/app/studyDecks/studySections/studyCards/reviewLogs/ReviewLogTypes";
import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import {
  advanceStep,
  buildNewSchedule,
  buildReviewDueAt,
  clampIntervalDays,
  restartSteps,
  roundEase,
  type SchedulingConfig,
  type StepParams,
} from "@/app/studyDecks/studySections/studyCards/cardSchedules/stepProgression";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";

// A two-button take on Anki's SM-2 flow. A new card moves through learning steps (minutes), graduates
// to a review interval (days) that grows by the ease factor each time the learner knew it, and drops
// into relearning steps when it is missed. Pure: no clock, no store.

/**
 * The share of the wait the card was given that the learner actually let pass, from 0 to 1. Answered
 * on time or late is 1. A clock that ran backwards counts as no time at all.
 */
function getElapsedShare({ schedule, answeredAt }: { schedule: CardSchedule; answeredAt: string }): number {
  const given = dateTimeStrings.minutesBetween({ from: schedule.lastReviewedAt, to: schedule.dueAt });
  if (given <= 0) return 1;
  const elapsed = Math.max(0, dateTimeStrings.minutesBetween({ from: schedule.lastReviewedAt, to: answeredAt }));
  return Math.min(1, elapsed / given);
}

function answerReviewCard({ schedule, outcome, answeredAt, goalDate, config }: StepParams & { outcome: ReviewOutcome }): CardSchedule {
  if (outcome === "knew") {
    const easeFactor = roundEase(Math.max(config.minimumEase, schedule.easeFactor + config.easeChangeOnKnew));
    // Early credit: growth is earned by the time the learner held the card for, so working ahead still
    // pushes the card out, but by less. On time or late it is the plain interval times the ease, and an
    // answer never shortens the interval. The share is judged against the capped due time the learner
    // was given, so answering exactly when the app asked is never "early".
    const creditedDays = schedule.intervalDays * getElapsedShare({ schedule, answeredAt });
    const intervalDays = clampIntervalDays({
      days: Math.max(schedule.intervalDays, creditedDays * easeFactor),
      config,
    });
    return {
      ...schedule,
      easeFactor,
      intervalDays,
      dueAt: buildReviewDueAt({ intervalDays, answeredAt, goalDate, config }),
    };
  }

  const lapsed: CardSchedule = {
    ...schedule,
    easeFactor: roundEase(Math.max(config.minimumEase, schedule.easeFactor - config.easeLossOnMiss)),
    // Can be zero (the default restarts the card). Graduating from relearning clamps it up to the minimum.
    intervalDays: Math.round(schedule.intervalDays * config.lapseIntervalMultiplier),
    lapses: schedule.lapses + 1,
  };
  return restartSteps({ schedule: lapsed, phase: "relearning", answeredAt, goalDate, config });
}

function answerCard({ schedule, outcome, answeredAt, goalDate, config }: StepParams & { outcome: ReviewOutcome }): CardSchedule {
  if (schedule.phase === "review") return answerReviewCard({ schedule, outcome, answeredAt, goalDate, config });
  if (outcome === "knew") return advanceStep({ schedule, answeredAt, goalDate, config });
  return restartSteps({ schedule, phase: schedule.phase, answeredAt, goalDate, config });
}

/**
 * The card's new schedule after one answer. Pass `null` for a card with no answers yet. "Knew it"
 * advances the card, and "missed" sends it back to the start of its steps (a review card also loses
 * ease and counts a lapse). Learning and relearning cards ignore how early the answer is: learn-ahead
 * is deliberate there.
 */
export function scheduleStep({
  cardKey,
  schedule,
  outcome,
  answeredAt,
  goalDate,
  config,
}: {
  cardKey: string;
  schedule: CardSchedule | null;
  outcome: ReviewOutcome;
  answeredAt: string;
  goalDate: string | null;
  config: SchedulingConfig;
}): CardSchedule {
  const current = schedule ?? buildNewSchedule({ cardKey, answeredAt, config });
  // `lastReviewedAt` moves only after the step, because the early-credit rule reads the previous one.
  const next = answerCard({ schedule: current, outcome, answeredAt, goalDate, config });
  return { ...next, lastReviewedAt: answeredAt };
}
