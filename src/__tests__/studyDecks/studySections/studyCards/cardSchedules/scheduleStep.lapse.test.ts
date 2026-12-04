import { describe, expect, it } from "vitest";
import { scheduleStep } from "@/app/studyDecks/studySections/studyCards/cardSchedules/scheduleStep";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";
import {
  localInstant,
  makeSchedulingConfig,
  makeTenDayReviewCard,
} from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

describe("scheduleStep: a review card that is missed", () => {
  const config = makeSchedulingConfig();
  const missedAt = localInstant({ day: 11 });

  function lapse(overrides: Parameters<typeof makeSchedulingConfig>[0] = {}) {
    return scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard(),
      outcome: "missed",
      answeredAt: missedAt,
      goalDate: null,
      config: makeSchedulingConfig(overrides),
    });
  }

  function answerRelearningCard({ lapsed, outcome }: { lapsed: ReturnType<typeof lapse>; outcome: "knew" | "missed" }) {
    return scheduleStep({
      cardKey: "card-1",
      schedule: lapsed,
      outcome,
      answeredAt: dateTimeStrings.addMinutes({ instant: lapsed.lastReviewedAt, minutes: 10 }),
      goalDate: null,
      config,
    });
  }

  it("loses ease, counts a lapse and enters relearning", () => {
    const next = lapse();
    expect(next.phase).toBe("relearning");
    expect(next.stepIndex).toBe(0);
    expect(next.easeFactor).toBe(2.3);
    expect(next.lapses).toBe(1);
    expect(next.intervalDays).toBe(0);
    expect(next.dueAt).toBe(dateTimeStrings.addMinutes({ instant: missedAt, minutes: 10 }));
  });

  it("does not take the ease below the floor", () => {
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard({ easeFactor: 1.4 }),
      outcome: "missed",
      answeredAt: missedAt,
      goalDate: null,
      config,
    });
    expect(next.easeFactor).toBe(1.3);
  });

  it("returns to review at the minimum interval when the lapse restarted the card", () => {
    const regraduated = answerRelearningCard({ lapsed: lapse(), outcome: "knew" });
    expect(regraduated.phase).toBe("review");
    expect(regraduated.intervalDays).toBe(1);
  });

  it("keeps a share of the interval when the lapse multiplier says so", () => {
    const lapsed = lapse({ lapseIntervalMultiplier: 0.5 });
    expect(lapsed.intervalDays).toBe(5);
    const regraduated = scheduleStep({
      cardKey: "card-1",
      schedule: lapsed,
      outcome: "knew",
      answeredAt: dateTimeStrings.addMinutes({ instant: lapsed.lastReviewedAt, minutes: 10 }),
      goalDate: null,
      config: makeSchedulingConfig({ lapseIntervalMultiplier: 0.5 }),
    });
    expect(regraduated.phase).toBe("review");
    expect(regraduated.intervalDays).toBe(5);
  });

  it("stays in relearning, with no second lapse, when the card is missed again", () => {
    const again = answerRelearningCard({ lapsed: lapse(), outcome: "missed" });
    expect(again.phase).toBe("relearning");
    expect(again.lapses).toBe(1);
  });

  it("lapses normally when missed well before it was due", () => {
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard(),
      outcome: "missed",
      answeredAt: localInstant({ day: 3 }),
      goalDate: null,
      config,
    });
    expect(next.phase).toBe("relearning");
    expect(next.lapses).toBe(1);
  });
});

describe("scheduleStep: with a goal date", () => {
  const config = makeSchedulingConfig();

  it("caps the due time but not the interval or the ease", () => {
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard(),
      outcome: "knew",
      answeredAt: localInstant({ day: 11 }),
      goalDate: "2026-06-20",
      config,
    });
    expect(next.intervalDays).toBe(25);
    expect(next.easeFactor).toBe(2.5);
    // Two days before the goal, at the start of the day.
    expect(next.dueAt).toBe(localInstant({ day: 18, hour: 0 }));
  });

  it("judges an answer against the capped due time the learner was given", () => {
    // A 25-day interval last answered on June 1 was capped to June 18, so the full wait was June 1
    // to June 18. Answering on June 18 is on time, not early: the interval grows from 25 to 63.
    const cappedDueAt = localInstant({ day: 18, hour: 0 });
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: makeTenDayReviewCard({ intervalDays: 25, dueAt: cappedDueAt }),
      outcome: "knew",
      answeredAt: cappedDueAt,
      goalDate: "2026-06-25",
      config,
    });
    expect(next.intervalDays).toBe(63);
    expect(next.dueAt).toBe(localInstant({ day: 23, hour: 0 }));
  });
});
