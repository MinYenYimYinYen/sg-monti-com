import { describe, expect, it } from "vitest";
import { deriveSchedules } from "@/app/studyDecks/studySections/studyCards/cardSchedules/deriveSchedules";
import type { ScheduledAnswer } from "@/app/studyDecks/studySections/studyCards/cardSchedules/CardScheduleTypes";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";
import {
  localInstant,
  makeSchedulingConfig,
} from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

// Card "a" is answered "knew" twice in ten minutes on June 1 (it graduates, due June 2 at 9:10),
// and then on time on June 2.
const start = localInstant({ day: 1, hour: 9 });
const graduatingAnswers: ScheduledAnswer[] = [
  { cardKey: "a", outcome: "knew", reviewedAt: start },
  { cardKey: "a", outcome: "knew", reviewedAt: dateTimeStrings.addMinutes({ instant: start, minutes: 10 }) },
];
const onTimeOnJune2: ScheduledAnswer = {
  cardKey: "a",
  outcome: "knew",
  reviewedAt: localInstant({ day: 2, hour: 9, minute: 10 }),
};

describe("deriveSchedules over a real history", () => {
  const config = makeSchedulingConfig();

  it("grows the interval on an on-time answer: 1 day x 2.5 rounds to 3", () => {
    const schedules = deriveSchedules({ answers: [...graduatingAnswers, onTimeOnJune2], goalDate: null, config });
    expect(schedules["a"]?.intervalDays).toBe(3);
    expect(schedules["a"]?.dueAt).toBe(localInstant({ day: 5, hour: 9, minute: 10 }));
  });

  it("applies the early credit: a card answered a day into its 3-day wait stays at 3 days", () => {
    const earlyOnJune3: ScheduledAnswer = {
      cardKey: "a",
      outcome: "knew",
      reviewedAt: localInstant({ day: 3, hour: 9, minute: 10 }),
    };
    const schedules = deriveSchedules({
      answers: [...graduatingAnswers, onTimeOnJune2, earlyOnJune3],
      goalDate: null,
      config,
    });
    // One of three days held: 3 x (1/3) x 2.5 is under 3, so the interval does not grow or shrink.
    expect(schedules["a"]?.intervalDays).toBe(3);
  });

  it("caps each card's due time with the goal date as it folds, and leaves the interval alone", () => {
    const schedules = deriveSchedules({
      answers: [...graduatingAnswers, onTimeOnJune2],
      goalDate: "2026-06-04",
      config,
    });
    // The interval is still 3 days, but the cutoff (the start of June 2) is behind the answer, so
    // the card waits the minimum interval: one day, to June 3.
    expect(schedules["a"]?.intervalDays).toBe(3);
    expect(schedules["a"]?.dueAt).toBe(localInstant({ day: 3, hour: 9, minute: 10 }));
  });

  it("re-derives a different due time when the goal date changes, from the same answers", () => {
    const answers = [...graduatingAnswers, onTimeOnJune2];
    const withoutGoal = deriveSchedules({ answers, goalDate: null, config });
    const withGoal = deriveSchedules({ answers, goalDate: "2026-06-04", config });
    expect(withGoal["a"]?.dueAt).not.toBe(withoutGoal["a"]?.dueAt);
    expect(withGoal["a"]?.intervalDays).toBe(withoutGoal["a"]?.intervalDays);
  });

  it("stops capping once the goal date has passed", () => {
    const afterGoal: ScheduledAnswer = {
      cardKey: "a",
      outcome: "knew",
      reviewedAt: localInstant({ day: 20, hour: 9 }),
    };
    const schedules = deriveSchedules({
      answers: [...graduatingAnswers, onTimeOnJune2, afterGoal],
      goalDate: "2026-06-04",
      config,
    });
    expect(schedules["a"]?.dueAt).toBe(
      dateTimeStrings.addDays({ instant: afterGoal.reviewedAt, days: schedules["a"]!.intervalDays }),
    );
  });
});
