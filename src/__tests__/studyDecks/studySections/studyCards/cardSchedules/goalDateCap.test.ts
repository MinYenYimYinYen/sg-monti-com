import { describe, expect, it } from "vitest";
import { capDueAtForGoal } from "@/app/studyDecks/studySections/studyCards/cardSchedules/goalDateCap";
import {
  localInstant,
  makeSchedulingConfig,
} from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

// The goal is June 30. With a two-day buffer the cutoff is the start of June 28.
describe("capDueAtForGoal", () => {
  const config = makeSchedulingConfig({ goalBufferDays: 2, minimumIntervalDays: 1 });
  const goalDate = "2026-06-30";
  const farAway = localInstant({ month: 7, day: 20 });

  it("leaves the due time alone when there is no goal date", () => {
    expect(capDueAtForGoal({ dueAt: farAway, answeredAt: localInstant({ day: 1 }), goalDate: null, config })).toBe(farAway);
  });

  it("leaves a due time alone when it is already before the cutoff", () => {
    const dueAt = localInstant({ day: 6 });
    expect(capDueAtForGoal({ dueAt, answeredAt: localInstant({ day: 1 }), goalDate, config })).toBe(dueAt);
  });

  it("pulls a later due time back to the start of the day the buffer before the goal", () => {
    const result = capDueAtForGoal({ dueAt: farAway, answeredAt: localInstant({ day: 1 }), goalDate, config });
    expect(result).toBe(localInstant({ day: 28, hour: 0 }));
  });

  it("does not pull a card closer than the minimum interval to the answer", () => {
    // The cutoff (the start of the 28th) is behind the answer plus a day (the 30th at 9:00).
    const result = capDueAtForGoal({ dueAt: farAway, answeredAt: localInstant({ day: 29 }), goalDate, config });
    expect(result).toBe(localInstant({ day: 30 }));
  });

  it("applies no cap once the goal date has arrived", () => {
    expect(capDueAtForGoal({ dueAt: farAway, answeredAt: localInstant({ day: 30 }), goalDate, config })).toBe(farAway);
  });

  it("applies no cap after the goal date has passed", () => {
    const dueAt = localInstant({ month: 8, day: 20 });
    expect(capDueAtForGoal({ dueAt, answeredAt: localInstant({ month: 7, day: 5 }), goalDate, config })).toBe(dueAt);
  });

  it("still caps an answer given at the very start of the day before the goal date", () => {
    const answeredAt = localInstant({ day: 29, hour: 0 });
    const result = capDueAtForGoal({ dueAt: farAway, answeredAt, goalDate, config });
    expect(result).toBe(localInstant({ day: 30, hour: 0 }));
  });

  it("uses the configured buffer", () => {
    const result = capDueAtForGoal({
      dueAt: farAway,
      answeredAt: localInstant({ day: 1 }),
      goalDate,
      config: makeSchedulingConfig({ goalBufferDays: 5 }),
    });
    expect(result).toBe(localInstant({ day: 25, hour: 0 }));
  });
});
