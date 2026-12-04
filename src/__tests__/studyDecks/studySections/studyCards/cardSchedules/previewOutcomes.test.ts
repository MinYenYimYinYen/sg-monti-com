import { describe, expect, it } from "vitest";
import { previewOutcomes } from "@/app/studyDecks/studySections/studyCards/cardSchedules/previewOutcomes";
import { scheduleStep } from "@/app/studyDecks/studySections/studyCards/cardSchedules/scheduleStep";
import { dateTimeStrings } from "@/lib/primatives/dates/dateTimeStrings";
import {
  localInstant,
  makeSchedulingConfig,
  makeTenDayReviewCard,
} from "@/__tests__/studyDecks/studySections/studyCards/cardSchedules/cardScheduleTestHelpers";

describe("previewOutcomes", () => {
  const config = makeSchedulingConfig();

  it("shows a new card's two outcomes", () => {
    const asOf = localInstant({ day: 1 });
    const preview = previewOutcomes({ cardKey: "card-1", schedule: null, asOf, goalDate: null, config });
    expect(preview.knew.dueAt).toBe(dateTimeStrings.addMinutes({ instant: asOf, minutes: 10 }));
    expect(preview.missed.dueAt).toBe(dateTimeStrings.addMinutes({ instant: asOf, minutes: 1 }));
  });

  it("matches exactly what a real answer at that moment produces", () => {
    const asOf = localInstant({ day: 11 });
    const schedule = makeTenDayReviewCard();
    const preview = previewOutcomes({ cardKey: "card-1", schedule, asOf, goalDate: "2026-06-20", config });
    for (const outcome of ["knew", "missed"] as const) {
      expect(preview[outcome]).toEqual(
        scheduleStep({ cardKey: "card-1", schedule, outcome, answeredAt: asOf, goalDate: "2026-06-20", config }),
      );
    }
  });

  it("shows the smaller, early-credit result when the card is studied ahead", () => {
    const asOf = localInstant({ day: 7 });
    const preview = previewOutcomes({ cardKey: "card-1", schedule: makeTenDayReviewCard(), asOf, goalDate: null, config });
    // Six of ten days held: 10 x 0.6 x 2.5 = 15 days, not the 25 of an on-time answer.
    expect(preview.knew.intervalDays).toBe(15);
    expect(preview.knew.dueAt).toBe(dateTimeStrings.addDays({ instant: asOf, days: 15 }));
  });

  it("shows the goal date's cap on the hint", () => {
    const asOf = localInstant({ day: 11 });
    const preview = previewOutcomes({ cardKey: "card-1", schedule: makeTenDayReviewCard(), asOf, goalDate: "2026-06-20", config });
    expect(preview.knew.dueAt).toBe(localInstant({ day: 18, hour: 0 }));
  });

  it("does not change the schedule it was given", () => {
    const schedule = makeTenDayReviewCard();
    const copy = { ...schedule };
    previewOutcomes({ cardKey: "card-1", schedule, asOf: localInstant({ day: 11 }), goalDate: null, config });
    expect(schedule).toEqual(copy);
  });
});
