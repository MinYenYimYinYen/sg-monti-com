import { describe, expect, it } from "vitest";
import { isDue, isDueWithin, isStudyingAhead } from "@/app/studyDecks/studySections/studyCards/cardSchedules/scheduleTiming";
import {
  localInstant,
  makeTenDayReviewCard,
} from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

describe("isDue", () => {
  it("treats a card with no schedule as due, because a new card is always available", () => {
    expect(isDue({ schedule: null, now: localInstant({ day: 1 }) })).toBe(true);
  });

  it("is due at the due time", () => {
    const schedule = makeTenDayReviewCard();
    expect(isDue({ schedule, now: schedule.dueAt })).toBe(true);
  });

  it("is due after the due time and not before it", () => {
    const schedule = makeTenDayReviewCard();
    expect(isDue({ schedule, now: localInstant({ day: 12 }) })).toBe(true);
    expect(isDue({ schedule, now: localInstant({ day: 10 }) })).toBe(false);
  });
});

describe("isDueWithin", () => {
  const schedule = makeTenDayReviewCard({ dueAt: localInstant({ day: 1, hour: 9, minute: 15 }) });

  it("treats a card with no schedule as due", () => {
    expect(isDueWithin({ schedule: null, now: localInstant({ day: 1 }), minutes: 20 })).toBe(true);
  });

  it("includes a card due inside the window", () => {
    expect(isDueWithin({ schedule, now: localInstant({ day: 1, hour: 9 }), minutes: 20 })).toBe(true);
  });

  it("includes a card due exactly at the edge of the window", () => {
    expect(isDueWithin({ schedule, now: localInstant({ day: 1, hour: 9 }), minutes: 15 })).toBe(true);
  });

  it("excludes a card due after the window", () => {
    expect(isDueWithin({ schedule, now: localInstant({ day: 1, hour: 9 }), minutes: 14 })).toBe(false);
  });

  it("includes a card that is already overdue", () => {
    expect(isDueWithin({ schedule, now: localInstant({ day: 2 }), minutes: 20 })).toBe(true);
  });
});

describe("isStudyingAhead", () => {
  it("is false for a card with no schedule", () => {
    expect(isStudyingAhead({ schedule: null, now: localInstant({ day: 1 }) })).toBe(false);
  });

  it("is true for a review card shown before it is due", () => {
    expect(isStudyingAhead({ schedule: makeTenDayReviewCard(), now: localInstant({ day: 5 }) })).toBe(true);
  });

  it("is false for a review card that is due, or overdue", () => {
    const schedule = makeTenDayReviewCard();
    expect(isStudyingAhead({ schedule, now: schedule.dueAt })).toBe(false);
    expect(isStudyingAhead({ schedule, now: localInstant({ day: 20 }) })).toBe(false);
  });

  it("is false for a learning or relearning card shown early by learn-ahead", () => {
    const dueAt = localInstant({ day: 1, hour: 9, minute: 10 });
    const now = localInstant({ day: 1, hour: 9 });
    expect(isStudyingAhead({ schedule: makeTenDayReviewCard({ phase: "learning", dueAt }), now })).toBe(false);
    expect(isStudyingAhead({ schedule: makeTenDayReviewCard({ phase: "relearning", dueAt }), now })).toBe(false);
  });
});
