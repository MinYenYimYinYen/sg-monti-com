import { makeCardSchedule } from "@/_builders/makeCardSchedule";
import type { StudyConfig } from "@/app/studyDecks/studyConfigConst";
import type { CardSchedule } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";

type SchedulingConfig = StudyConfig["scheduling"];

/**
 * The scheduling numbers are written out here, not read from `STUDY_CONFIG`, so tuning the real
 * config never changes what these tests expect. State a value in the test when it is what the test
 * is about.
 */
export function makeSchedulingConfig(overrides: Partial<SchedulingConfig> = {}): SchedulingConfig {
  return {
    learningStepsMinutes: [1, 10],
    relearningStepsMinutes: [10],
    graduatingIntervalDays: 1,
    startingEase: 2.5,
    minimumEase: 1.3,
    easeChangeOnKnew: 0,
    easeLossOnMiss: 0.2,
    lapseIntervalMultiplier: 0,
    minimumIntervalDays: 1,
    maximumIntervalDays: 365,
    goalBufferDays: 2,
    ...overrides,
  };
}

/**
 * An ISO instant for a local time in 2026, June unless a month is given (1 to 12). The scheduler
 * works in the device's local days, so the tests build their moments the same way and pass in any
 * time zone. Stay between April and October: no daylight-saving change falls there, which keeps
 * "a day later" at the same clock time.
 */
export function localInstant({
  day,
  hour = 9,
  minute = 0,
  month = 6,
}: {
  day: number;
  hour?: number;
  minute?: number;
  month?: number;
}): string {
  return new Date(2026, month - 1, day, hour, minute).toISOString();
}

/**
 * A review card last answered on June 1 at 9:00 and due on June 11 at 9:00: a ten-day interval at
 * ease 2.5, so answering it on time gives 25 days.
 */
export function makeTenDayReviewCard(overrides: Partial<CardSchedule> = {}): CardSchedule {
  return makeCardSchedule({
    phase: "review",
    intervalDays: 10,
    easeFactor: 2.5,
    lastReviewedAt: localInstant({ day: 1 }),
    dueAt: localInstant({ day: 11 }),
    ...overrides,
  });
}
