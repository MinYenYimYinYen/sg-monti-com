import { describe, expect, it } from "vitest";
import { scheduleStep } from "@/app/studyDecks/studySections/studyCards/cardSchedules/scheduleStep";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";
import {
  localInstant,
  makeSchedulingConfig,
} from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

describe("scheduleStep: a new card and the learning steps", () => {
  const config = makeSchedulingConfig();
  const answeredAt = localInstant({ day: 1 });

  it("moves to the second learning step when the learner knew it", () => {
    const next = scheduleStep({ cardKey: "card-1", schedule: null, outcome: "knew", answeredAt, goalDate: null, config });
    expect(next.phase).toBe("learning");
    expect(next.stepIndex).toBe(1);
    expect(next.dueAt).toBe(dateTimeStrings.addMinutes({ instant: answeredAt, minutes: 10 }));
  });

  it("comes back in the first step's minutes when the learner missed it", () => {
    const next = scheduleStep({ cardKey: "card-1", schedule: null, outcome: "missed", answeredAt, goalDate: null, config });
    expect(next.phase).toBe("learning");
    expect(next.stepIndex).toBe(0);
    expect(next.dueAt).toBe(dateTimeStrings.addMinutes({ instant: answeredAt, minutes: 1 }));
    expect(next.lapses).toBe(0);
  });

  it("starts at the starting ease and records when the card was first seen", () => {
    const next = scheduleStep({
      cardKey: "card-7",
      schedule: null,
      outcome: "knew",
      answeredAt,
      goalDate: null,
      config: makeSchedulingConfig({ startingEase: 2.1 }),
    });
    expect(next.cardKey).toBe("card-7");
    expect(next.easeFactor).toBe(2.1);
    expect(next.firstReviewedAt).toBe(answeredAt);
    expect(next.lastReviewedAt).toBe(answeredAt);
  });

  it("graduates to the graduating interval when the last learning step is passed", () => {
    const first = scheduleStep({ cardKey: "card-1", schedule: null, outcome: "knew", answeredAt, goalDate: null, config });
    const secondAt = dateTimeStrings.addMinutes({ instant: answeredAt, minutes: 10 });
    const second = scheduleStep({ cardKey: "card-1", schedule: first, outcome: "knew", answeredAt: secondAt, goalDate: null, config });
    expect(second.phase).toBe("review");
    expect(second.intervalDays).toBe(1);
    expect(second.dueAt).toBe(dateTimeStrings.addDays({ instant: secondAt, days: 1 }));
    expect(second.firstReviewedAt).toBe(answeredAt);
    expect(second.lastReviewedAt).toBe(secondAt);
  });

  it("graduates at once when there are no learning steps", () => {
    const next = scheduleStep({
      cardKey: "card-1",
      schedule: null,
      outcome: "knew",
      answeredAt,
      goalDate: null,
      config: makeSchedulingConfig({ learningStepsMinutes: [], graduatingIntervalDays: 3 }),
    });
    expect(next.phase).toBe("review");
    expect(next.intervalDays).toBe(3);
  });

  it("goes back to the first step when a learning card is missed", () => {
    const first = scheduleStep({ cardKey: "card-1", schedule: null, outcome: "knew", answeredAt, goalDate: null, config });
    const missedAt = dateTimeStrings.addMinutes({ instant: answeredAt, minutes: 10 });
    const next = scheduleStep({ cardKey: "card-1", schedule: first, outcome: "missed", answeredAt: missedAt, goalDate: null, config });
    expect(next.phase).toBe("learning");
    expect(next.stepIndex).toBe(0);
    expect(next.dueAt).toBe(dateTimeStrings.addMinutes({ instant: missedAt, minutes: 1 }));
  });

  it("graduates a learn-ahead card normally when it is answered before its step is due", () => {
    const first = scheduleStep({ cardKey: "card-1", schedule: null, outcome: "knew", answeredAt, goalDate: null, config });
    const secondAt = dateTimeStrings.addMinutes({ instant: answeredAt, minutes: 1 });
    const second = scheduleStep({ cardKey: "card-1", schedule: first, outcome: "knew", answeredAt: secondAt, goalDate: null, config });
    expect(second.phase).toBe("review");
    expect(second.intervalDays).toBe(1);
  });
});
