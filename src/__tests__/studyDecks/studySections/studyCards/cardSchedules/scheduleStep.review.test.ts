import { describe, expect, it } from "vitest";
import { scheduleStep } from "@/app/studyDecks/studySections/studyCards/cardSchedules/scheduleStep";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";
import {
  localInstant,
  makeSchedulingConfig,
  makeTenDayReviewCard,
} from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

describe("scheduleStep: a review card answered on time or late", () => {
  const config = makeSchedulingConfig();

  it("multiplies the interval by the ease when answered when due", () => {
    const answeredAt = localInstant({ day: 11 });
    const next = scheduleStep({ cardKey: "card-1", schedule: makeTenDayReviewCard(), outcome: "knew", answeredAt, goalDate: null, config });
    expect(next.intervalDays).toBe(25);
    expect(next.dueAt).toBe(dateTimeStrings.addDays({ instant: answeredAt, days: 25 }));
    expect(next.lastReviewedAt).toBe(answeredAt);
  });

  it("gives lateness no bonus", () => {
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard(),
      outcome: "knew",
      answeredAt: localInstant({ day: 21 }),
      goalDate: null,
      config,
    });
    expect(next.intervalDays).toBe(25);
  });

  it("changes the ease by the configured amount when the learner knew it", () => {
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard(),
      outcome: "knew",
      answeredAt: localInstant({ day: 11 }),
      goalDate: null,
      config: makeSchedulingConfig({ easeChangeOnKnew: 0.1 }),
    });
    expect(next.easeFactor).toBe(2.6);
    expect(next.intervalDays).toBe(26);
  });

  it("never grows the interval past the maximum", () => {
    const dueAt = dateTimeStrings.addDays({ instant: localInstant({ day: 1 }), days: 300 });
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard({ intervalDays: 300, dueAt }),
      outcome: "knew",
      answeredAt: dueAt,
      goalDate: null,
      config,
    });
    expect(next.intervalDays).toBe(365);
  });
});

describe("scheduleStep: a review card answered early (early credit)", () => {
  const config = makeSchedulingConfig();

  // A ten-day interval at ease 2.5 is 25 days on time. Early, the growth is earned by the days held.
  it.each([
    { daysHeld: 10, expectedIntervalDays: 25 },
    { daysHeld: 8, expectedIntervalDays: 20 },
    { daysHeld: 6, expectedIntervalDays: 15 },
    { daysHeld: 4, expectedIntervalDays: 10 },
    { daysHeld: 2, expectedIntervalDays: 10 },
  ])("gives $expectedIntervalDays days when answered after $daysHeld of 10", ({ daysHeld, expectedIntervalDays }) => {
    const answeredAt = dateTimeStrings.addDays({ instant: localInstant({ day: 1 }), days: daysHeld });
    const next = scheduleStep({ cardKey: "card-1", schedule: makeTenDayReviewCard(), outcome: "knew", answeredAt, goalDate: null, config });
    expect(next.intervalDays).toBe(expectedIntervalDays);
    expect(next.dueAt).toBe(dateTimeStrings.addDays({ instant: answeredAt, days: expectedIntervalDays }));
  });

  it("never shortens the interval, even when answered a minute after the last answer", () => {
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard(),
      outcome: "knew",
      answeredAt: dateTimeStrings.addMinutes({ instant: localInstant({ day: 1 }), minutes: 1 }),
      goalDate: null,
      config,
    });
    expect(next.intervalDays).toBe(10);
  });

  it("treats a clock that ran backwards as no time held, not a shorter interval", () => {
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard(),
      outcome: "knew",
      answeredAt: localInstant({ day: 1, hour: 8 }),
      goalDate: null,
      config,
    });
    expect(next.intervalDays).toBe(10);
  });

  it("treats a card that was due the moment it was last answered as on time", () => {
    const answeredAt = localInstant({ day: 1 });
    const schedule = makeTenDayReviewCard({ dueAt: answeredAt });
    const next = scheduleStep({ cardKey: "card-1", schedule, outcome: "knew", answeredAt, goalDate: null, config });
    expect(next.intervalDays).toBe(25);
  });
});
